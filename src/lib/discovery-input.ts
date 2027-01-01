export function hasDiscoveryInput(message?: string, photo?: File) {
	return Boolean(message?.trim() || photo);
}
