import { BUSINESS } from "@/lib/business";

type Props = {
  className?: string;
};

export function Logo({ className }: Props) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- static logo file
    <img src={BUSINESS.logoSrc} alt={BUSINESS.name} className={className} />
  );
}
