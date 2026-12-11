import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

export function RazorpayPaymentButton({ paymentButtonId }: { paymentButtonId: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    setStatus("loading");
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/payment-button.js";
    script.dataset["payment_button_id"] = paymentButtonId;
    script.async = true;
    script.onload = () => setStatus("ready");
    script.onerror = () => setStatus("error");
    const timer = window.setTimeout(() => {
      form.replaceChildren();
      form.appendChild(script);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      script.onload = null;
      script.onerror = null;
    };
  }, [paymentButtonId, attempt]);

  return (
    <div className="w-full min-w-0 space-y-3">
      <form className="starter-payment-form" ref={formRef} aria-label="Starter plan Razorpay payment" onSubmit={(event) => event.preventDefault()} />
      {status === "loading" ? <p role="status" className="text-sm text-muted-foreground">Loading secure payment…</p> : null}
      {status === "error" ? (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-destructive">Payment could not be loaded. Please try again.</p>
          <Button variant="outline" onClick={() => setAttempt((value) => value + 1)}>Retry payment</Button>
        </div>
      ) : null}
    </div>
  );
}