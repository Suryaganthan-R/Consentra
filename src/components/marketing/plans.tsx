import { TiltCard } from "@/components/motion/tilt-card";
import { listPlans } from "@/server/services/plans";

const rupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

/** Prices come from the database. Plans that cannot be bought yet say so. */
export async function Plans() {
  const plans = await listPlans();
  return (
    <ul className="grid gap-4 md:grid-cols-3">
      {plans.map((plan) => (
        <li key={plan.id} className="flex">
          <TiltCard className="w-full p-6">
            <h3 className="font-semibold">{plan.name}</h3>
            <p className="mt-2">
              <span className="font-mono text-3xl tracking-tighter">
                {rupees.format(plan.priceMonthlyInr)}
              </span>
              <span className="text-sm text-muted">{plan.priceMonthlyInr ? " per month" : ""}</span>
            </p>
            <p className="mt-2 text-sm text-accent-text">
              {plan.available ? "Available now" : "Planned, not yet available"}
            </p>
            <ul className="mt-4 flex flex-col gap-2 text-sm text-muted">
              <li>
                {plan.userLimit} {plan.userLimit === 1 ? "user" : "users"}
              </li>
              {plan.features.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
          </TiltCard>
        </li>
      ))}
    </ul>
  );
}
