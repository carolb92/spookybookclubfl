import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabaseClient";
import { SectionEmptyHint } from "@/components/common/SectionEmptyHint";
import { bookKeys } from "@/lib/queryKeys";
import { cn } from "@/lib/utils";
import { DNFBookCard } from "./DNFBookCard";
import SectionLabel from "../common/SectionLabel";

// The DNF list stays short, so cards sit in a centered, wrapping row instead
// of the Read tab's grid (where a lone card hugs the left column). Item widths
// mirror that grid's column widths (2 / 3 / 4 columns with gap-3 = 0.75rem)
// so DNF cards render at the same size as Read cards.
const LIST_CLASS = "flex flex-wrap justify-center gap-3";
const ITEM_WIDTH_CLASS =
	"w-[calc((100%-0.75rem)/2)] md:w-[calc((100%-1.5rem)/3)] xl:w-[calc((100%-2.25rem)/4)]";

async function fetchDNFBooks() {
	const { data, error } = await supabase
		.from("books")
		.select("*")
		.eq("status", "dnf")
		.order("date_finished", { ascending: false, nullsFirst: false });

	if (error) {
		console.error("Failed to fetch DNF books:", error);
		throw new Error("Failed to fetch DNF books. Try again.");
	}

	return data;
}

export function DNFPanel() {
	const {
		data: books = [],
		isPending,
		error,
	} = useQuery({
		queryKey: bookKeys.byStatus("dnf"),
		queryFn: fetchDNFBooks,
	});

	if (error) {
		return (
			<p className="text-sm text-(--spooky-dust) text-center py-4">
				{error.message}
			</p>
		);
	}

	if (isPending) {
		return (
			<div className={LIST_CLASS}>
				<div
					className={cn(
						ITEM_WIDTH_CLASS,
						"relative rounded-sm border border-(--spooky-border) bg-(--spooky-card) overflow-hidden",
					)}
				>
					<div className="aspect-2/3 bg-(--spooky-skeleton) animate-pulse" />
					<div className="px-3 pt-2 pb-3 flex flex-col gap-2 items-center">
						<div className="h-2 w-20 rounded-sm bg-(--spooky-skeleton)" />
						<div className="h-2 w-16 rounded-sm bg-(--spooky-skeleton) opacity-60" />
					</div>
				</div>
			</div>
		);
	}

	if (books.length === 0) {
		return (
			<div>
				<SectionLabel>Did Not Fuckwith</SectionLabel>
				<SectionEmptyHint>
					No abandoned books — mama didn't raise no quitters.
				</SectionEmptyHint>
			</div>
		);
	}

	return (
		<div>
			<SectionLabel>Did Not Fuckwith</SectionLabel>
			<div className={LIST_CLASS}>
				{books.map((book) => (
					<div key={book.id} className={ITEM_WIDTH_CLASS}>
						<DNFBookCard book={book} />
					</div>
				))}
			</div>
		</div>
	);
}
