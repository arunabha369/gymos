import { usePortal } from './usePortal';
import { Spinner } from '../../components/ui';
import { ProgressTab } from '../MemberProfile';

export default function PortalProgress() {
  const { data, isLoading } = usePortal();
  if (isLoading) return <Spinner />;
  return <div className="space-y-5"><h1 className="font-display text-2xl font-bold">My progress</h1><ProgressTab measurements={data.measurements} portal /></div>;
}
