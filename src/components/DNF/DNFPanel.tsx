import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabaseClient";
import { SectionEmptyHint } from "@/components/common/SectionEmptyHint";
import { bookKeys } from "@/lib/queryKeys";
import { DNFBookCard } from "./DNFBookCard";
import SectionLabel from "../common/SectionLabel";

async function fetchDNFBooks() {
	const { data, error } = await supabase
		.from("books")
		.select("*")
		.eq("status", "dnf")
		.order("date_finished", { ascending: false });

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
			<div className="grid grid-cols-2 md:grid-cols-3 gap-3">
				{Array.from({ length: 3 }).map((_, i) => (
					<div
						key={i}
						className="relative rounded-sm border border-(--spooky-border) bg-(--spooky-card) overflow-hidden"
					>
						<div className="aspect-2/3 bg-(--spooky-skeleton) animate-pulse" />
						<div className="px-3 pt-2 pb-3 flex flex-col gap-2 items-center">
							<div className="h-2 w-20 rounded-sm bg-(--spooky-skeleton)" />
							<div className="h-2 w-16 rounded-sm bg-(--spooky-skeleton) opacity-60" />
						</div>
					</div>
				))}
			</div>
		);
	}

	if (books.length === 0) {
		return (
			<div>
				<SectionLabel>Did Not Fuck(with)</SectionLabel>
				<SectionEmptyHint>
					No abandoned books — mama didn't raise no quitters.
				</SectionEmptyHint>
			</div>
		);
	}

	return (
		<div>
			<SectionLabel>Did Not Fuck(with)</SectionLabel>
			<div className="grid grid-cols-2 md:grid-cols-3 gap-3 xl:grid-cols-4">
				{books.map((book) => (
					<DNFBookCard key={book.id} book={book} />
				))}
			</div>
		</div>
	);
}
