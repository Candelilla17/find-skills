export function errorText(err: unknown): string {
    const data = (err as { response?: { data?: { error?: unknown; message?: unknown } } }).response?.data;
    if (typeof data?.error === 'string') return data.error;
    if (typeof data?.message === 'string') return data.message;
    if (err instanceof Error) return err.message;
    return 'Algo salió mal. Inténtalo de nuevo.';
}
