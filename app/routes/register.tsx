import { AuthPage } from "~/components/auth-page";
export function meta() { return [{ title: "Регистрация — Карта рыбака" }]; }
export default function RegisterRoute() { return <AuthPage mode="register" />; }
