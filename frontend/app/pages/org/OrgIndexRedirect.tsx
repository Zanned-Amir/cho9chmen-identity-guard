import { redirect } from "react-router";

export function loader() {
  throw redirect("/org/overview");
}

export default function OrgIndexRedirect() {
  return null;
}
