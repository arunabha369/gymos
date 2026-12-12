import { Dumbbell, Salad } from 'lucide-react';
import { usePortal } from './usePortal';
import { Card, Spinner, Empty } from '../../components/ui';
import { WorkoutView, DietView } from '../MemberProfile';

export default function PortalTraining() {
  const { data, isLoading } = usePortal();
  if (isLoading) return <Spinner />;
  const w = data.assignments.find((a) => a.kind === 'workout')?.workoutPlan;
  const d = data.assignments.find((a) => a.kind === 'diet')?.dietPlan;
  return (
    <div className="space-y-5">
      <h1 className="font-display text-2xl font-bold">My training</h1>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Workout plan">{w ? <WorkoutView plan={w} /> : <Empty icon={Dumbbell} title="No workout plan yet" text="Your coach will add one soon." />}</Card>
        <Card title="Diet plan">{d ? <DietView plan={d} /> : <Empty icon={Salad} title="No diet plan yet" text="Ask your coach for a meal plan." />}</Card>
      </div>
    </div>
  );
}
