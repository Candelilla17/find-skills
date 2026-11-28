import { api } from '@appdeploy/client';
import { getConnectionId, onRealtime, subscribe, unsubscribe } from './realtime';

type SignalKind = 'join' | 'leave' | 'description' | 'candidate';
type Signal = { from: string; to: string | null; kind: SignalKind; data: any };

type Peer = {
    id: string;
    name: string;
    pc: RTCPeerConnection;
    polite: boolean;
    makingOffer: boolean;
    ignoreOffer: boolean;
    audio: RTCRtpTransceiver;
    video: RTCRtpTransceiver;
    stream: MediaStream;
    pendingCandidates: RTCIceCandidateInit[];
};

export type RemotePeer = { id: string; name: string; stream: MediaStream; state: RTCPeerConnectionState };

const ICE_SERVERS: RTCIceServer[] = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
];

/** Pide cámara + micrófono; si falla, prueba combinaciones más simples. null = modo solo escucha. */
export async function acquireMedia(): Promise<MediaStream | null> {
    const attempts: MediaStreamConstraints[] = [
        { audio: true, video: { width: { ideal: 1280 }, height: { ideal: 720 } } },
        { audio: true, video: false },
        { audio: false, video: true },
    ];
    for (const constraints of attempts) {
        try {
            return await navigator.mediaDevices.getUserMedia(constraints);
        } catch {
            // Siguiente combinación.
        }
    }
    return null;
}

/**
 * Sala tipo Zoom en malla (cada participante conecta con todos).
 * Señalización: POST /api/calls/signal y entity_type 'call' por WebSocket.
 * Negociación "perfect negotiation" para resolver colisiones de offers.
 * Recomendado hasta 4-6 participantes.
 */
export class CallSession {
    readonly room: string;
    readonly selfId: string;
    readonly selfName: string;
    /** Stream local para la vista previa (se reemplaza al cambiar pistas). */
    localStream: MediaStream = new MediaStream();

    private peers = new Map<string, Peer>();
    private micTrack: MediaStreamTrack | null = null;
    private camTrack: MediaStreamTrack | null = null;
    private screenTrack: MediaStreamTrack | null = null;
    private connectionId = '';
    private unsubscribeRealtime: (() => void) | null = null;
    private onChange: () => void;

    constructor(room: string, selfId: string, selfName: string, onChange: () => void) {
        this.room = room;
        this.selfId = selfId;
        this.selfName = selfName;
        this.onChange = onChange;
    }

    async start(media: MediaStream | null): Promise<void> {
        this.micTrack = media?.getAudioTracks()[0] ?? null;
        this.camTrack = media?.getVideoTracks()[0] ?? null;
        this.rebuildLocal();
        this.connectionId = await getConnectionId();
        this.unsubscribeRealtime = onRealtime(message => this.onMessage(message));
        await subscribe('call', this.room);
        await this.send('join', null, { name: this.selfName });
    }

    async leave(): Promise<void> {
        try {
            await this.send('leave', null, null);
        } catch {
            // Si no llega, los demás lo verán al desconectarse.
        }
        this.unsubscribeRealtime?.();
        this.unsubscribeRealtime = null;
        await unsubscribe('call', this.room).catch(() => undefined);
        for (const id of [...this.peers.keys()]) this.dropPeer(id);
        this.micTrack?.stop();
        this.camTrack?.stop();
        this.screenTrack?.stop();
    }

    remotePeers(): RemotePeer[] {
        return [...this.peers.values()].map(p => ({
            id: p.id,
            name: p.name,
            stream: p.stream,
            state: p.pc.connectionState,
        }));
    }

    get micOn(): boolean {
        return !!this.micTrack?.enabled;
    }

    get camOn(): boolean {
        return !!this.camTrack?.enabled;
    }

    get sharing(): boolean {
        return this.screenTrack !== null;
    }

    toggleMic(): void {
        if (!this.micTrack) throw new Error('No hay micrófono disponible');
        this.micTrack.enabled = !this.micTrack.enabled;
        this.onChange();
    }

    async toggleCam(): Promise<void> {
        if (!this.camTrack) {
            const media = await navigator.mediaDevices.getUserMedia({ video: true }).catch(() => null);
            const track = media?.getVideoTracks()[0];
            if (!track) throw new Error('No se pudo acceder a la cámara');
            this.camTrack = track;
            this.applyVideo();
            return;
        }
        this.camTrack.enabled = !this.camTrack.enabled;
        this.onChange();
    }

    async startShare(): Promise<void> {
        const display = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
        const track = display.getVideoTracks()[0];
        if (!track) throw new Error('No se pudo capturar la pantalla');
        track.onended = () => this.stopShare();
        this.screenTrack = track;
        this.applyVideo();
    }

    stopShare(): void {
        this.screenTrack?.stop();
        this.screenTrack = null;
        this.applyVideo();
    }

    private currentVideo(): MediaStreamTrack | null {
        return this.screenTrack ?? this.camTrack;
    }

    /** Cambia la pista de vídeo en todas las conexiones sin renegociar. */
    private applyVideo(): void {
        const video = this.currentVideo();
        for (const peer of this.peers.values()) {
            void peer.video.sender.replaceTrack(video);
        }
        this.rebuildLocal();
        this.onChange();
    }

    private rebuildLocal(): void {
        const tracks = [this.micTrack, this.currentVideo()].filter((t): t is MediaStreamTrack => t !== null);
        this.localStream = new MediaStream(tracks);
    }

    private onMessage(message: any): void {
        const payload = message?.payload;
        if (message?.type !== 'entity.update' || payload?.entity_type !== 'call') return;
        if (payload.entity_id !== this.room) return;
        const signal = payload.data as Signal | undefined;
        if (!signal || signal.from === this.selfId) return;
        if (signal.to !== null && signal.to !== this.selfId) return;
        this.handleSignal(signal).catch(err => console.error('Señal de llamada fallida', err));
    }

    private async handleSignal(signal: Signal): Promise<void> {
        switch (signal.kind) {
            case 'join':
                this.dropPeer(signal.from);
                this.createPeer(signal.from, signal.data?.name ?? signal.from);
                this.onChange();
                return;
            case 'leave':
                this.dropPeer(signal.from);
                this.onChange();
                return;
            case 'description':
                await this.handleDescription(signal.from, signal.data);
                return;
            case 'candidate':
                await this.handleCandidate(signal.from, signal.data);
                return;
        }
    }

    private async handleDescription(id: string, description: RTCSessionDescriptionInit): Promise<void> {
        const peer = this.peers.get(id) ?? this.createPeer(id, id);
        const { pc } = peer;
        const offerCollision = description.type === 'offer' && (peer.makingOffer || pc.signalingState !== 'stable');
        peer.ignoreOffer = !peer.polite && offerCollision;
        if (peer.ignoreOffer) return;

        await pc.setRemoteDescription(description);
        for (const candidate of peer.pendingCandidates.splice(0)) {
            await pc.addIceCandidate(candidate);
        }
        if (description.type === 'offer') {
            await pc.setLocalDescription();
            const local = pc.localDescription;
            if (local) await this.send('description', id, { type: local.type, sdp: local.sdp });
        }
    }

    private async handleCandidate(id: string, candidate: RTCIceCandidateInit): Promise<void> {
        const peer = this.peers.get(id);
        if (!peer) return;
        if (!peer.pc.remoteDescription) {
            peer.pendingCandidates.push(candidate);
            return;
        }
        try {
            await peer.pc.addIceCandidate(candidate);
        } catch (err) {
            if (!peer.ignoreOffer) console.error('ICE candidate rechazado', err);
        }
    }

    private createPeer(id: string, name: string): Peer {
        const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
        const peer: Peer = {
            id,
            name,
            pc,
            polite: this.selfId < id,
            makingOffer: false,
            ignoreOffer: false,
            audio: pc.addTransceiver('audio', { direction: 'sendrecv' }),
            video: pc.addTransceiver('video', { direction: 'sendrecv' }),
            stream: new MediaStream(),
            pendingCandidates: [],
        };
        this.peers.set(id, peer);
        void peer.audio.sender.replaceTrack(this.micTrack);
        void peer.video.sender.replaceTrack(this.currentVideo());

        pc.onnegotiationneeded = async () => {
            try {
                peer.makingOffer = true;
                await pc.setLocalDescription();
                const local = pc.localDescription;
                if (local) await this.send('description', id, { type: local.type, sdp: local.sdp });
            } catch (err) {
                console.error('Negociación fallida', err);
            } finally {
                peer.makingOffer = false;
            }
        };
        pc.onicecandidate = ({ candidate }) => {
            if (candidate) void this.send('candidate', id, candidate.toJSON());
        };
        pc.ontrack = ({ track }) => {
            peer.stream.addTrack(track);
            this.onChange();
        };
        pc.onconnectionstatechange = () => {
            if (pc.connectionState === 'failed') pc.restartIce();
            this.onChange();
        };
        return peer;
    }

    private dropPeer(id: string): void {
        const peer = this.peers.get(id);
        if (!peer) return;
        peer.pc.close();
        this.peers.delete(id);
    }

    private async send(kind: SignalKind, to: string | null, data: unknown): Promise<void> {
        await api.post('/api/calls/signal', {
            room: this.room,
            from: this.selfId,
            to,
            kind,
            data,
            connection_id: this.connectionId,
        });
    }
}
