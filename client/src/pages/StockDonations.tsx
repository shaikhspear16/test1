import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

// Fill these in once the masjid treasurer confirms them, then remove the draft notice.
const TBC = "To be confirmed";

const TRANSFER_DETAILS = [
  { label: "Receiving brokerage", value: TBC },
  { label: "DTC number", value: TBC },
  { label: "Account name", value: TBC },
  { label: "Account number", value: TBC },
  { label: "Tax ID (EIN)", value: "83-1967983" },
];

const CONTACT = [
  { label: "Contact person", value: TBC },
  { label: "Email", value: TBC },
  { label: "Phone", value: TBC },
];

function DetailList({ items }: { items: { label: string; value: string }[] }) {
  return (
    <dl className="divide-y divide-border/50">
      {items.map((item) => (
        <div key={item.label} className="flex flex-wrap justify-between gap-x-4 py-2 text-sm">
          <dt className="text-muted-foreground">{item.label}</dt>
          <dd className={item.value === TBC ? "italic text-muted-foreground" : "font-medium break-all"}>
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default function StockDonations() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      <main className="flex-grow">
        <section className="py-12 hero-gradient">
          <div className="max-w-3xl mx-auto px-4 text-center">
            <Badge className="mb-4 bg-primary/10 text-primary border-primary/20 px-3 py-1">
              Support GIC
            </Badge>
            <h1 className="text-4xl md:text-5xl font-black mb-4">Donate Stock</h1>
            <p className="text-muted-foreground leading-relaxed">
              Support your masjid by giving stocks, mutual funds, or ETFs directly from your brokerage account.
            </p>
          </div>
        </section>

        <div className="max-w-3xl mx-auto px-4 py-10 space-y-6">
          <p role="note" className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
            <strong>Draft:</strong> transfer details are not final. Please do not send a transfer yet.
          </p>

          <section>
            <h2 className="text-2xl font-bold mb-3">Why give stock?</h2>
            <p className="text-muted-foreground leading-relaxed">
              When you donate appreciated securities held for more than one year, you generally pay no capital
              gains tax on the growth, and you may be able to deduct their full market value if you itemize.
              GIC is a 501(c)(3) nonprofit. Please consult your tax advisor.
            </p>
          </section>

          <Card>
            <CardHeader>
              <CardTitle className="text-xl">1. Give these details to your broker</CardTitle>
            </CardHeader>
            <CardContent>
              <DetailList items={TRANSFER_DETAILS} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-xl">2. Tell us it's coming</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Send us your name, address, the security, number of shares, and the fund you want to support, so
                we can match your gift and send a receipt.
              </p>
              <DetailList items={CONTACT} />
            </CardContent>
          </Card>
        </div>
      </main>

      <Footer />
    </div>
  );
}
