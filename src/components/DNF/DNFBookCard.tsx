import type { Tables } from "@/lib/database.types";
import { FinishedBookCard } from "@/components/common/FinishedBookCard";

interface DNFBookCardProps {
	book: Tables<"books">;
}

// FinishedBookCard shows date_finished, which for DNF books is the date the
// group gave up.
export function DNFBookCard({ book }: DNFBookCardProps) {
	return (
		<FinishedBookCard book={book}>
			<span className="font-section text-xs uppercase tracking-widest text-(--spooky-crimson)">
				{book.dnf_percent != null ? `DNF at ${book.dnf_percent}%` : "DNF"}
			</span>
		</FinishedBookCard>
	);
}
