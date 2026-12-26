import { AuthPage } from "~/components/auth-page";
export function meta() { return [{ title: "Авторизация — Карта рыбака" }]; }
export default function LoginRoute() { return <AuthPage mode="login" />; }
