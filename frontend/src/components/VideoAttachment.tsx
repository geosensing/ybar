import type { TaskFile } from '@/types';

export default function VideoAttachment({ file }: { file: TaskFile }) {
  const url = `/api/tasks/files/${file.id}`;
  return (
    <div>
      <video controls playsInline preload="metadata" src={url} aria-label="Submitted video" className="w-full rounded-lg" />
      <a href={url} download={file.file_path} className="text-sm text-primary-600 hover:underline">
        Download video ({file.file_path})
      </a>
    </div>
  );
}
