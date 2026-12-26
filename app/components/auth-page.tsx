import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { useAuth } from "~/contexts/auth-context";
import { ApiError } from "~/services/api-client";
import { loginRequest, registerRequest } from "~/services/auth-service";

type Mode = "login" | "register";

export function AuthPage({ mode }: { mode: Mode }) {
    const navigate = useNavigate();
    const { setSession } = useAuth();
    const register = mode === "register";
    const [firstName, setFirstName] = useState("");
    const [lastName, setLastName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirm, setConfirm] = useState("");
    const [touched, setTouched] = useState<Record<string, boolean>>({});
    const [submitted, setSubmitted] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [formError, setFormError] = useState("");
    const [serverErrors, setServerErrors] = useState<Record<string, string>>({});

    const errors = {
        firstName: !firstName.trim()
            ? "Введите имя"
            : firstName.trim().length < 2 || firstName.trim().length > 32
              ? "Имя должно содержать от 2 до 32 символов"
              : "",
        lastName: !lastName.trim()
            ? "Введите фамилию"
            : lastName.trim().length < 2 || lastName.trim().length > 32
              ? "Фамилия должна содержать от 2 до 32 символов"
              : "",
        email: !email.trim()
            ? "Введите почту"
            : email.trim().length > 255
              ? "Почта должна содержать не более 255 символов"
              : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
                ? ""
                : "Введите корректную почту",
        password: !password
            ? "Введите пароль"
            : register && password.length < 8
              ? "Пароль должен содержать минимум 8 символов"
              : register && new TextEncoder().encode(password).length > 72
                ? "Пароль слишком длинный (максимум 72 байта)"
                : "",
        confirm: confirm && confirm === password ? "" : "Пароли не совпадают",
    };
    const valid = register
        ? Object.values(errors).every((error) => !error)
        : !errors.email && password.length > 0;
    const showError = (key: keyof typeof errors) =>
        (touched[key] || submitted) && (!!errors[key] || !!serverErrors[key]);

    const submit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setSubmitted(true);
        setFormError("");
        setServerErrors({});
        if (!valid || isSubmitting) return;

        setIsSubmitting(true);
        try {
            const normalizedEmail = email.trim().toLowerCase();
            const response = register
                ? await registerRequest({
                      email: normalizedEmail,
                      password,
                      displayName: `${firstName.trim()} ${lastName.trim()}`,
                  })
                : await loginRequest({ email: normalizedEmail, password });

            setSession(response.accessToken, response.user);
            navigate("/");
        } catch (error) {
            if (error instanceof ApiError) {
                const mapped: Record<string, string> = {};
                for (const [field, message] of Object.entries(error.fieldErrors)) {
                    const normalizedField = field.toLowerCase();
                    if (normalizedField.includes("email")) mapped.email = message;
                    else if (normalizedField.includes("password")) mapped.password = message;
                    else if (normalizedField.includes("displayname")) {
                        mapped.firstName = message;
                        mapped.lastName = message;
                    } else if (normalizedField.includes("firstname")) mapped.firstName = message;
                    else if (normalizedField.includes("lastname")) mapped.lastName = message;
                }

                if (error.status === 409) mapped.email = error.message;
                else if (error.status === 401) mapped.password = error.message;
                setServerErrors(mapped);
                if (
                    error.status === 0 ||
                    error.status >= 500 ||
                    (error.status >= 400 && error.status <= 409 && Object.keys(mapped).length === 0)
                ) {
                    setFormError(error.message);
                }
            } else {
                setFormError("Не удалось выполнить запрос. Попробуйте ещё раз.");
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    const field = (
        key: keyof typeof errors,
        value: string,
        setter: (value: string) => void,
        placeholder: string,
        icon: "user" | "mail" | "key" | "shield",
        type = "text",
    ) => {
        const invalid = showError(key);
        const errorMessage = serverErrors[key] || errors[key];
        return (
            <div className="space-y-1">
                <label
                    className={`auth-input ${invalid ? "auth-input-invalid" : ""}`}
                >
                    <input
                        type={type}
                        value={value}
                        placeholder={placeholder}
                        autoComplete={
                            key === "password"
                                ? register
                                    ? "new-password"
                                    : "current-password"
                                : key === "email"
                                  ? "email"
                                  : "off"
                        }
                        maxLength={key === "firstName" || key === "lastName" ? 32 : key === "email" ? 255 : undefined}
                        onChange={(event) => {
                            setter(event.target.value);
                            setServerErrors((old) => ({ ...old, [key]: "" }));
                        }}
                        onBlur={() =>
                            setTouched((old) => ({ ...old, [key]: true }))
                        }
                        aria-invalid={invalid}
                    />
                    <AuthIcon name={icon} invalid={invalid} />
                </label>
                {invalid && (
                    <p className="px-2 text-[11px] text-[#ad4c4c]">
                        {errorMessage}
                    </p>
                )}
            </div>
        );
    };

    return (
        <main className="auth-page min-h-dvh bg-white px-5 py-7">
            <form
                onSubmit={submit}
                noValidate
                className="mx-auto flex min-h-[calc(100dvh-3.5rem)] w-full max-w-[390px] flex-col"
            >
                <div className="flex flex-col items-center">
                    <div className="auth-logo" aria-hidden="true">
                        <svg
                            width="50"
                            height="50"
                            viewBox="0 0 100 100"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                            className="-ml-1.5"
                        >
                            <path
                                d="M84.0814 7.57836C76.6338 7.92731 67.6401 9.7717 61.1234 12.2807C47.6911 17.4816 39.1297 25.8395 33.6603 39.1159C31.682 43.9179 29.87 51.0795 29.1385 57.0946C29.0055 58.158 28.8559 59.0553 28.8227 59.0885C28.7894 59.1217 24.4671 59.4541 19.2305 59.8196C13.9773 60.1686 9.52203 60.5009 9.32254 60.5507C9.10643 60.6006 8.69082 60.8664 8.35834 61.1489C7.24452 62.1293 7.2279 63.7909 8.32509 64.738C8.6742 65.0371 12.1819 66.599 17.9505 69.025C17.9505 69.025 25.4536 71.2564 27.0439 72.8467C28.6342 74.437 30.9672 82.0687 30.9672 82.0687C33.4109 87.7846 35.0734 91.4734 35.3393 91.7559C36.1706 92.62 37.6667 92.7529 38.5977 92.0218C39.512 91.3073 39.512 91.2907 40.2102 81.0219C40.576 75.7047 40.8918 71.2682 40.9417 71.1685C40.9749 71.0688 41.5402 70.9358 42.2217 70.8694C45.7294 70.5204 51.099 69.4238 55.2385 68.1942C74.1401 62.6111 85.3781 50.4979 90.2323 30.5087C91.4625 25.4241 92.0942 20.9378 92.4101 14.9061C92.6428 10.3699 92.5431 9.77171 91.4293 8.62519C90.9305 8.11008 90.4152 7.76114 89.983 7.64483C89.3679 7.47867 86.8077 7.44543 84.0814 7.57836ZM86.8095 14.1736C86.7596 14.7552 86.6765 16.0845 86.6266 17.1313C86.5102 19.5572 85.9185 23.437 85.0644 26.6245C84.2103 29.812 83.6015 31.9925 83.4186 32.1753C83.2856 32.3248 81.2719 31.273 79.7259 30.3758C74.3396 27.1855 70.6455 22.8121 68.3015 17.0297L67.8693 15.9995L68.7338 15.7669C72.175 14.8031 73.8426 14.3398 77.2339 13.8745C79.8938 13.5256 83.7506 13.1932 85.5128 13.16L86.8926 13.1434L86.8095 14.1736ZM63.2967 19.6532C66.5717 27.5957 72.005 33.2171 79.7519 36.4573C80.766 36.8893 81.6637 37.2881 81.7302 37.3546C81.7967 37.4044 81.5307 38.2186 81.1317 39.1325C78.0396 46.4104 73.4601 51.1746 67.5087 55.312C60.2772 60.3467 51.6773 63.7612 40.4394 64.8745C38.0954 65.1071 36.9186 66.6156 36.4199 67.6292C36.1041 68.2773 36.0209 69.0084 35.7051 73.8437C35.5056 76.8512 35.3393 76.562 35.3227 76.5952C35.2895 76.6119 35.3095 76.1328 34.1292 73.3745C32.9489 70.6162 32.3138 68.8519 31.4693 68.0075C30.6249 67.1631 28.9258 66.8111 26.4488 65.7643C23.9552 64.7175 23.4394 64.7879 23.4394 64.738C23.4394 64.6882 23.3533 64.522 26.3291 64.3226C30.3521 64.0567 31.8981 63.8906 32.3138 63.6912C33.278 63.2259 35.09 62.5447 35.3393 60.0855C36.3035 50.7306 37.7999 43.1204 41.3741 36.4573C45.8626 28.0993 51.4105 22.9266 60.6535 18.8058C61.5179 18.407 62.6355 18.1079 62.7519 18.1245C62.8682 18.1411 62.9476 18.8224 63.2967 19.6532Z"
                                fill="white"
                            />
                            <path
                                d="M76.9637 17.962C75.7707 18.5913 74.857 20.3031 75.0347 21.6372C75.2377 23.2986 76.6083 24.7083 78.2835 24.96C79.6287 25.1865 81.2785 24.3307 81.9892 23.0721C83.8674 19.7744 80.3394 16.1999 76.9637 17.962Z"
                                fill="white"
                            />
                        </svg>
                    </div>
                    <h1 className="mt-2 text-[18px] font-semibold text-neutral-900">
                        {register ? "Регистрация" : "Авторизация"}
                    </h1>
                </div>

                <div className="mt-4 space-y-2">
                    {register && (
                        <>
                            {field(
                                "firstName",
                                firstName,
                                setFirstName,
                                "Имя",
                                "user",
                            )}
                            {field(
                                "lastName",
                                lastName,
                                setLastName,
                                "Фамилия",
                                "user",
                            )}
                        </>
                    )}
                    {field("email", email, setEmail, "Почта", "mail", "email")}
                    {field(
                        "password",
                        password,
                        setPassword,
                        "Пароль",
                        "key",
                        "password",
                    )}
                    {register &&
                        field(
                            "confirm",
                            confirm,
                            setConfirm,
                            "Подтв. пароль",
                            "shield",
                            "password",
                        )}
                </div>

                {formError && (
                    <p
                        role="alert"
                        className="mt-3 text-center text-xs text-[#ad4c4c]"
                    >
                        {formError}
                    </p>
                )}

                <div className="mt-auto space-y-2 pt-8">
                    <button
                        type="submit"
                        disabled={!valid || isSubmitting}
                        className={`auth-primary ${valid && !isSubmitting ? "auth-primary-ready" : ""}`}
                        aria-busy={isSubmitting}
                    >
                        {isSubmitting ? (
                            <svg className="size-4 animate-spin" viewBox="0 0 24 24" aria-label="Загрузка">
                                <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="3" opacity="0.25" />
                                <path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                            </svg>
                        ) : register ? "Зарегистрироваться" : "Войти"}
                    </button>
                    <Link
                        to={register ? "/login" : "/register"}
                        className="auth-secondary"
                    >
                        {register ? "Авторизация" : "Регистрация"}
                    </Link>
                </div>
            </form>
        </main>
    );
}

function AuthIcon({
    name,
    invalid,
}: {
    name: "user" | "mail" | "key" | "shield";
    invalid: boolean;
}) {
    const common = {
        fill: "none",
        stroke: invalid ? "#ad4c4c" : "#737373",
        strokeWidth: 2,
        strokeLinecap: "round" as const,
        strokeLinejoin: "round" as const,
    };
    return (
        <svg viewBox="0 0 24 24" className="size-5 shrink-0" {...common}>
            {name === "user" && (
                <>
                    <circle cx="12" cy="8" r="3.5" />
                    <path d="M5 20c.7-3.5 3.1-5.3 7-5.3s6.3 1.8 7 5.3" />
                </>
            )}
            {name === "mail" && (
                <>
                    <rect x="3" y="5" width="18" height="14" rx="2" />
                    <path d="m4 7 8 6 8-6" />
                </>
            )}
            {name === "key" && (
                <>
                    <circle cx="8" cy="14" r="4" />
                    <path d="m11 11 9-7 2 2-2 2 2 2-3 3-2-2-3 3" />
                </>
            )}
            {name === "shield" && (
                <>
                    <path d="M12 3 20 6v6c0 5-3.5 8-8 10-4.5-2-8-5-8-10V6l8-3Z" />
                    <rect x="10" y="10" width="4" height="5" rx="1" />
                    <path d="M11 10V8.8a1 1 0 0 1 2 0V10" />
                </>
            )}
        </svg>
    );
}
