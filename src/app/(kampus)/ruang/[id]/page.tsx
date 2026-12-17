import { Chat } from "@/components/Chat";
import { notFound } from "next/navigation";
export default async function Page({ params }: { params: Promise<{id:string}> }) {
  const { id } = await params;
  if (!/^[1-9]\d*$/.test(id)) notFound();
  return <Chat key={id} id={id}/>;
}
