import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { markAsDNF } from "@/services/bookActions";
import { bookKeys } from "@/lib/queryKeys";

interface DNFDialogProps {
	bookId: string;
	bookTitle: string;
}

/** Returns the parsed percent, null for blank, or undefined if invalid. */
function parsePercent(raw: string): number | null | undefined {
	const trimmed = raw.trim();
	if (trimmed === "") return null;
	if (!/^\d{1,3}$/.test(trimmed)) return undefined;
	const n = Number(trimmed);
	return n <= 100 ? n : undefined;
}

export function DNFDialog({ bookId, bookTitle }: DNFDialogProps) {
	const queryClient = useQueryClient();
	const [open, setOpen] = useState(false);
	const [percentInput, setPercentInput] = useState("");

	const percent = parsePercent(percentInput);
	const isInvalid = percent === undefined;

	const mutation = useMutation({
		mutationFn: async (value: number | null) => {
			const err = await markAsDNF(bookId, value);
			if (err) throw new Error(err);
		},
		onSuccess: () => {
			setOpen(false);
			// Status moves currently_reading → dnf, and last_meeting_date (cached
			// alongside currently_reading, and used for on-deck scheduling) changes,
			// so refresh every book list — same approach as useCurrentlyReadingFlow.
			queryClient.invalidateQueries({ queryKey: bookKeys.all });
		},
	});

	function handleOpenChange(next: boolean) {
		setOpen(next);
		if (!next) {
			// A failure may mean this card was stale (book already moved) or that
			// the book moved but the schedule update failed. Refresh on close rather
			// than on error, so the message stays readable — refreshing immediately
			// could unmount this card (and dialog) out from under it.
			if (mutation.isError) {
				queryClient.invalidateQueries({ queryKey: bookKeys.all });
			}
			setPercentInput("");
			mutation.reset();
		}
	}

	return (
		<>
			<Button
				type="button"
				variant="ghost"
				className={`h-8 px-3 text-xs uppercase tracking-widest border border-(--spooky-crimson)/50 text-(--spooky-dust)/50 bg-transparent hover:bg-(--spooky-crimson)/8 hover:border-(--spooky-crimson)/60 hover:text-(--spooky-crimson)/70 transition-colors duration-200`}
				onClick={() => setOpen(true)}
			>
				Mark as DNF
			</Button>

			<Dialog open={open} onOpenChange={handleOpenChange}>
				<DialogContent className="max-w-sm border-(--spooky-border) bg-(--spooky-surface) text-(--spooky-parchment) shadow-2xl shadow-black/70 max-md:top-1/3">
					<DialogHeader>
						<DialogTitle className="font-display text-base tracking-wide text-(--spooky-parchment)">
							Abandon this one?
						</DialogTitle>
						<DialogDescription className="text-(--spooky-dust) text-sm">
							<span className="text-(--spooky-parchment) font-semibold">
								{bookTitle}
							</span>{" "}
							will be moved to the DNF pile.
						</DialogDescription>
					</DialogHeader>

					<form
						className="flex flex-col gap-4"
						onSubmit={(e) => {
							e.preventDefault();
							if (!isInvalid) mutation.mutate(percent);
						}}
					>
						<div className="flex flex-col gap-1.5">
							<Label
								htmlFor="dnf-percent"
								className="text-xs text-(--spooky-dust)"
							>
								How far did the group get, on average? (optional)
							</Label>
							<div className="flex items-center gap-2">
								<Input
									id="dnf-percent"
									inputMode="numeric"
									placeholder="e.g. 40"
									value={percentInput}
									onChange={(e) => setPercentInput(e.target.value)}
									aria-invalid={isInvalid || undefined}
									className="w-24 border-(--spooky-border) text-(--spooky-parchment)"
								/>
								<span className="text-sm text-(--spooky-dust)">%</span>
							</div>
							{isInvalid && (
								<p className="text-xs text-red-400/80">
									Enter a whole number from 0 to 100, or leave it blank.
								</p>
							)}
						</div>

						{mutation.error && (
							<p className="text-xs text-red-400/80">
								{mutation.error.message}
							</p>
						)}

						<div className="flex flex-col gap-2">
							<Button
								type="submit"
								disabled={isInvalid || mutation.isPending}
								className="bg-(--spooky-crimson) hover:bg-(--spooky-crimson)/80 text-(--spooky-parchment) border border-(--spooky-crimson)/60 transition-all duration-150 disabled:opacity-50"
							>
								{mutation.isPending ? "Saving…" : "DNF it"}
							</Button>
							<Button
								type="button"
								variant="outline"
								onClick={() => handleOpenChange(false)}
								disabled={mutation.isPending}
								className="text-(--spooky-dust) hover:text-(--spooky-parchment) hover:bg-(--spooky-border)/40"
							>
								Actually, we'll try to push through
							</Button>
						</div>
					</form>
				</DialogContent>
			</Dialog>
		</>
	);
}
