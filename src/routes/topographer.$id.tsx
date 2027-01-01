import { createFileRoute } from "@tanstack/react-router";
import { Editor } from "@/editor/Editor";

export const Route = createFileRoute("/topographer/$id")({
  component: () => {
    const { id } = Route.useParams();
    return <Editor key={id} id={id} />;
  },
});
