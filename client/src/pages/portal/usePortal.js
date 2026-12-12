import { useApi } from '../../lib/hooks';
export const usePortal = () => useApi('portal', '/portal/me');
