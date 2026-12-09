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
import { ActionButton } from "@/components/TBR/ActionButton";
import { markAsRead } from "@/services/bookActions";
import { bookKeys } from "@/lib/queryKeys";

interface MarkAsReadDialogProps {
	bookId: string;
	bookTitle: string;
}

export function MarkAsReadDialog({ bookId, bookTitle }: MarkAsReadDialogProps) {
	const queryClient = useQueryClient();
	const [open, setOpen] = useState(false);

	const mutation = useMutation({
		mutationFn: async () => {
			const err = await markAsRead(bookId);
			if (err) throw new Error(err);
		},
		onSuccess: () => {
			setOpen(false);
			// Status moves currently_reading → read, and last_meeting_date (cached
			// alongside currently_reading, and used for on-deck scheduling) changes,
			// so refresh every book list — same approach as DNFDialog.
			queryClient.invalidateQueries({ queryKey: bookKeys.all });
		},
	});

	function handleOpenChange(next: boolean) {
		setOpen(next);
		if (!next) {
			// On failure the card may be stale; refresh on close (not on error) so
			// the message stays readable — see DNFDialog.
			if (mutation.isError) {
				queryClient.invalidateQueries({ queryKey: bookKeys.all });
			}
			mutation.reset();
		}
	}

	return (
		<>
			<ActionButton onClick={() => setOpen(true)}>Mark as Read</ActionButton>

			<Dialog open={open} onOpenChange={handleOpenChange}>
				<DialogContent className="max-w-sm border-(--spooky-border) bg-(--spooky-surface) text-(--spooky-parchment) shadow-2xl shadow-black/70 max-md:top-1/3">
					<DialogHeader>
						<DialogTitle className="font-display text-base tracking-wide text-(--spooky-parchment)">
							Finished this one?
						</DialogTitle>
						<DialogDescription className="text-(--spooky-dust) text-sm">
							<span className="text-(--spooky-parchment) font-semibold">
								{bookTitle}
							</span>{" "}
							will be moved to your Read list.
						</DialogDescription>
					</DialogHeader>

					{mutation.error && (
						<p className="text-xs text-red-400/80">{mutation.error.message}</p>
					)}

					<div className="flex flex-col gap-2">
						<Button
							onClick={() => mutation.mutate()}
							disabled={mutation.isPending}
							className="bg-(--spooky-crimson) hover:bg-(--spooky-crimson)/80 text-(--spooky-parchment) border border-(--spooky-crimson)/60 transition-all duration-150 disabled:opacity-50"
						>
							{mutation.isPending ? "Saving…" : "Yup, we read it"}
						</Button>
						<Button
							variant="outline"
							onClick={() => handleOpenChange(false)}
							disabled={mutation.isPending}
							className="text-(--spooky-dust) hover:text-(--spooky-parchment) hover:bg-(--spooky-border)/40"
						>
							Not yet
						</Button>
					</div>
				</DialogContent>
			</Dialog>
		</>
	);
}
