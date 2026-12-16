import RecordWorkspace from "@/features/records/RecordWorkspace";

export default function ResourcePage({ resource, title, description }: { resource: string; title: string; description: string }) {
  return <RecordWorkspace resource={resource} title={title} description={description} />;
}
