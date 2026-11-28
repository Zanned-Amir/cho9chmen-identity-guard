import { redirect } from "react-router";

export function loader() {
  throw redirect("/backoffice/overview/dashboard");
}

export default function BackofficeIndexRedirect() {
  return null;
}
