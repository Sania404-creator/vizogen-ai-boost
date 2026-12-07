import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Button } from "@/components/ui/button";

export function PaymentQr({ link, amount, product }: { link: string; amount: number; product: string }) {
  const [result, setResult] = useState<{ link: string; image: string } | null>(null);
  const [failedLink, setFailedLink] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setFailedLink(null);
    void QRCode.toDataURL(link, { margin: 4, width: 240, errorCorrectionLevel: "M" })
      .then((image) => { if (active) setResult({ link, image }); })
      .catch(() => { if (active) setFailedLink(link); });
    return () => { active = false; };
  }, [link, attempt]);

  const image = result?.link === link ? result.image : null;
  return (
    <div className="flex flex-col items-center gap-3 border-t border-border pt-4">
      <div className="flex size-48 shrink-0 items-center justify-center">
        {image ? <img src={image} width={192} height={192} alt={`${product} UPI payment QR for ₹${amount.toLocaleString("en-IN")}`} />
          : failedLink === link ? <Button variant="outline" onClick={() => setAttempt((value) => value + 1)}>Retry QR code</Button>
          : <span role="status" className="text-sm text-muted-foreground">Generating QR code…</span>}
      </div>
      <p className="text-center text-sm text-muted-foreground">Scan to pay ₹{amount.toLocaleString("en-IN")} with any UPI app.</p>
    </div>
  );
}