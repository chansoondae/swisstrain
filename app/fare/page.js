import FareSearchClient from "@/components/FareSearchClient";

export const metadata = {
  title: "Swiss Rail Fares — Search",
  description: "Look up point-to-point rail fares across Switzerland."
};

export default function FarePage() {
  return <FareSearchClient />;
}
