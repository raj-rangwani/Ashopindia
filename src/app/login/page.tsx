import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { LoginForm } from "./form";

export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: false } };

export default async function LoginPage() {
  if (await currentUser()) redirect("/erp");
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-denim p-4 text-white lg:justify-end lg:pr-[8vw]">
      <Image src="/images/metal-id.jpg" alt="" fill sizes="100vw" priority className=" object-cover" />
      <div className="absolute inset-0 bg-gradient-to-r from-denim/40 via-denim/80 to-denim" />
      <p className="absolute bottom-10 left-10 hidden max-w-md font-display text-4xl leading-tight lg:block">
        Every order, from the market to the <em className="text-mustard">bill in Tally</em>.
      </p>
      <div className="relative w-full max-w-md animate-rise rounded-3xl border border-white/15 bg-denim/60 p-6 shadow-2xl sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <span className="rounded-2xl bg-paper p-2"><Image src="/images/mark.png" alt="" width={36} height={36} className="size-9 object-contain" /></span>
          <div>
            <h1 className="font-display text-2xl font-semibold">Ashop ERP</h1>
            <p className="text-xs text-white/60">Choose your profile to sign in</p>
          </div>
        </div>
        <LoginForm />
        <div className="stitch mt-6 opacity-60" />
      </div>
    </main>
  );
}
