import type { Task } from '@/types';

export default function TaskVisit({ task }: { task: Task }) {
  return (
    <dl className="space-y-1 text-sm text-gray-600">
      {task.location_name && <div><dt className="sr-only">Location</dt><dd>{task.location_name}</dd></div>}
      {task.latitude != null && task.longitude != null && (
        <div><dt className="sr-only">Coordinates</dt><dd>{task.latitude.toFixed(4)}, {task.longitude.toFixed(4)}</dd></div>
      )}
      {task.start_time && <div><dt className="inline font-medium">Start </dt><dd className="inline">{task.start_time}</dd></div>}
      {task.end_time && <div><dt className="inline font-medium">End </dt><dd className="inline">{task.end_time}</dd></div>}
    </dl>
  );
}
