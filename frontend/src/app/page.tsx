import AuthRedirect from "@/components/common/AuthRedirect";
import KelostatsSite from "@/components/landing/KelostatsSite";

export default function Home() {
  return (
    <>
      <AuthRedirect />
      <KelostatsSite />
    </>
  );
}
