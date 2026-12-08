import type { Tables } from "@/lib/database.types";
import { FinishedBookCard } from "@/components/common/FinishedBookCard";
import { DevilRating } from "./DevilRating";

interface ReadBookCardProps {
	book: Tables<"books">;
	avgRating: number | null;
}

export function ReadBookCard({ book, avgRating }: ReadBookCardProps) {
	return (
		<FinishedBookCard book={book}>
			<DevilRating rating={avgRating ?? book.historical_avg_rating} />
		</FinishedBookCard>
	);
}
