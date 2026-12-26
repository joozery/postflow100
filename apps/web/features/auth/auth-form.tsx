"use client";

import Image from "next/image";
import riverView from "./river-view.jpg";
import { Brand } from "@/components/brand";
import { zodResolver } from "@hookform/resolvers/zod";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { useI18n } from "@/lib/i18n";

const schema = z.object({
  name: z.string().max(100),
  organizationName: z.string().max(120),
  email: z.email("validation.email"),
  password: z.string().min(1, "validation.required").max(128),
});
const registerSchema = schema.extend({
  name: z.string().min(1, "validation.required").max(100),
  organizationName: z.string().min(1, "validation.required").max(120),
  password: z.string().min(8, "validation.password").max(128),
});
type Values = z.infer<typeof schema>;

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const { t, lang, setLang } = useI18n();
  const [failure, setFailure] = useState("");
  const register_ = mode === "register";
  const { register, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(register_ ? registerSchema : schema),
    defaultValues: { name: "", organizationName: "", email: "", password: "" },
  });
  const error = (key: keyof Values) => {
    const message = formState.errors[key]?.message;
    return message ? t(message) : undefined;
  };

  const submit = handleSubmit(async (values) => {
    setFailure("");
    if (register_) {
      const response = await fetch("/api/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(values) });
      if (!response.ok) {
        const code = (await response.json().catch(() => null))?.error?.code ?? "INTERNAL_ERROR";
        return setFailure(t(`error.${code}`));
      }
    }
    const result = await signIn("credentials", { email: values.email, password: values.password, redirect: false });
    if (!result || result.error) return setFailure(t("error.INVALID_CREDENTIALS"));
    window.location.assign("/dashboard");
  });

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="grid w-full max-w-sm overflow-hidden rounded-2xl border border-line bg-surface shadow-lg shadow-slate-200/60 md:max-w-4xl md:grid-cols-2">
      <div className="relative h-32 md:h-auto md:min-h-[480px]">
        <Image src={riverView} fill alt="" sizes="(min-width: 768px) 448px, 384px" className="object-cover" />
      </div>
      <form onSubmit={submit} noValidate className="w-full min-w-0 self-center space-y-4 p-6 md:p-9">
        <div className="flex items-center justify-between">
          <Brand />
          <button type="button" className="text-xs font-semibold" onClick={() => setLang(lang === "th" ? "en" : "th")}>{lang === "th" ? "EN" : "ไทย"}</button>
        </div>
        <h1 className="text-xl font-semibold">{t(register_ ? "auth.register" : "auth.signIn")}</h1>
        {register_ && (
          <>
            <Field label={t("auth.name")} error={error("name")}><Input autoComplete="name" {...register("name")} /></Field>
            <Field label={t("auth.organization")} error={error("organizationName")}><Input autoComplete="organization" {...register("organizationName")} /></Field>
          </>
        )}
        <Field label={t("auth.email")} error={error("email")}><Input type="email" autoComplete="email" {...register("email")} /></Field>
        <Field label={t("auth.password")} error={error("password")}>
          <Input type="password" autoComplete={register_ ? "new-password" : "current-password"} {...register("password")} />
        </Field>
        {failure && <p role="alert" className="text-error">{failure}</p>}
        <Button type="submit" variant="primary" className="w-full" loading={formState.isSubmitting}>{t(register_ ? "auth.register" : "auth.signIn")}</Button>
        <p className="text-center text-muted">
          <Link className="text-primary hover:underline" href={register_ ? "/login" : "/register"}>{t(register_ ? "auth.haveAccount" : "auth.noAccount")}</Link>
        </p>
      </form>
      </div>
    </main>
  );
}
