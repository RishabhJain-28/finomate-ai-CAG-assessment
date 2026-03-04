export function getApiErrorMessage(err: unknown): string {
  const axiosMsg = (err as { response?: { data?: { message?: unknown } } })?.response?.data
    ?.message;
  if (axiosMsg) return String(axiosMsg);
  if (err instanceof Error) return err.message;
  return 'An unexpected error occurred.';
}
