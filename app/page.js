import ItineraryPlanner from "@/components/ItineraryPlanner";

export const metadata = {
  title: "Swiss Rail Planner",
  description:
    "Plan your Swiss itinerary, total point-to-point fares, and compare Swiss Travel Pass options."
};

export default function HomePage() {
  return <ItineraryPlanner />;
}
