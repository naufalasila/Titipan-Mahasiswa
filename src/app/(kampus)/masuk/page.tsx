import { AuthForm } from "@/components/AuthForm";
import { adminDestination } from "@/lib/admin-nav";

export default async function Page({searchParams}:{searchParams:Promise<{google?:string;github?:string;facebook?:string;next?:string}>}){
  const query = await searchParams;
  const provider=(["google","facebook","github"] as const).find(id=>typeof query[id]==="string");
  return <AuthForm provider={provider} status={provider?query[provider]:undefined} adminNext={adminDestination(query.next)}/>;
}
