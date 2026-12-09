import { supabase } from "@/lib/supabaseClient";
import { parseDateString, addDays, localISODate, MEETING_INTERVAL_DAYS } from "@/lib/utils";

export async function getCurrentlyReadingBook(): Promise<{
	data: { id: string; title: string } | null;
	error: string | null;
}> {
	const { data, error } = await supabase
		.from("books")
		.select("id, title")
		.eq("status", "currently_reading")
		.limit(1)
		.maybeSingle();

	if (error) return { data: null, error: "Something went wrong. Please try again." };
	return { data, error: null };
}

export async function markAsCurrentlyReading(bookId: string): Promise<string | null> {
	const { error } = await supabase
		.from("books")
		.update({ status: "currently_reading", date_started: localISODate(new Date()) })
		.eq("id", bookId);

	return error ? "Failed to update. Please try again." : null;
}

export function markAsRead(bookId: string): Promise<string | null> {
	return finishCurrentBook(bookId, { status: "read" });
}

/**
 * Marks the currently-reading book as DNF. `date_finished` doubles as the
 * "date we gave up" for DNF books. `percent` is the group's optional 0-100
 * estimate of how far they got (null = not provided).
 */
export function markAsDNF(bookId: string, percent: number | null): Promise<string | null> {
	return finishCurrentBook(bookId, { status: "dnf", dnf_percent: percent });
}

const ALREADY_MOVED_ERROR =
	"This book isn't currently being read anymore — someone may have already moved it. Refresh to see the latest.";

/**
 * Shared by markAsRead and markAsDNF: moves the book out of currently_reading,
 * stamps date_finished, and advances app_settings.last_meeting_date to this
 * book's meeting date so the on-deck schedule keeps moving.
 *
 * Every query is guarded on status = 'currently_reading' so a stale screen
 * can't overwrite a book another member already finished.
 */
async function finishCurrentBook(
	bookId: string,
	update: { status: "read" } | { status: "dnf"; dnf_percent: number | null },
): Promise<string | null> {
	const { data: book, error: fetchError } = await supabase
		.from("books")
		.select("next_meeting_date")
		.eq("id", bookId)
		.eq("status", "currently_reading")
		.maybeSingle();

	if (fetchError) return "Failed to update. Please try again.";
	if (!book) return ALREADY_MOVED_ERROR;

	const { data: updated, error: updateError } = await supabase
		.from("books")
		// Write the user's local calendar date (YYYY-MM-DD), not a UTC timestamp:
		// parseDateString reads only the date portion, so an evening toISOString()
		// in a US timezone would land on tomorrow's UTC date.
		.update({ ...update, date_finished: localISODate(new Date()) })
		.eq("id", bookId)
		.eq("status", "currently_reading")
		.select("id");

	if (updateError) return "Failed to update. Please try again.";
	// Someone moved the book between the read above and this update.
	if (!updated || updated.length === 0) return ALREADY_MOVED_ERROR;

	if (book.next_meeting_date) {
		const { error: settingsError } = await supabase
			.from("app_settings")
			.update({ last_meeting_date: book.next_meeting_date })
			.not("last_meeting_date", "is", null);

		if (settingsError) {
			return "The book was moved, but the meeting schedule couldn't be updated. Please let an admin know.";
		}
	}

	return null;
}

export async function markAsOnDeck(bookId: string): Promise<string | null> {
	// Find the furthest-out meeting date from existing on_deck/currently_reading books
	// to compute this book's suggested meeting date (one meeting interval after that anchor)
	const { data: anchor } = await supabase
		.from("books")
		.select("next_meeting_date")
		.in("status", ["on_deck", "currently_reading"])
		.not("next_meeting_date", "is", null)
		.order("next_meeting_date", { ascending: false })
		.limit(1)
		.maybeSingle();

	let nextMeetingDate: string | null = null;

	if (anchor?.next_meeting_date) {
		const d = parseDateString(anchor.next_meeting_date);
		d.setDate(d.getDate() + MEETING_INTERVAL_DAYS);
		nextMeetingDate = localISODate(d);
	} else {
		// No anchor in queue — fall back to app_settings: currently_reading ≈ last_meeting + 1 interval,
		// so this book ≈ last_meeting + 2 intervals
		const { data: settings } = await supabase
			.from("app_settings")
			.select("last_meeting_date")
			.limit(1)
			.maybeSingle();
		if (settings?.last_meeting_date) {
			const d = parseDateString(settings.last_meeting_date);
			d.setDate(d.getDate() + MEETING_INTERVAL_DAYS * 2);
			nextMeetingDate = localISODate(d);
		}
	}

	const { error } = await supabase
		.from("books")
		.update({ status: "on_deck", next_meeting_date: nextMeetingDate })
		.eq("id", bookId);

	return error ? "Failed to update. Please try again." : null;
}

export async function updateMeetingDate(bookId: string, date: Date): Promise<string | null> {
	const { error } = await supabase
		.from("books")
		.update({ next_meeting_date: localISODate(date) })
		.eq("id", bookId);
	return error ? "Failed to update. Please try again." : null;
}

export async function cascadeOnDeckDates(oldBase: Date | null, newBase: Date): Promise<string | null> {
	const { data: books, error } = await supabase
		.from("books")
		.select("id, next_meeting_date")
		.eq("status", "on_deck")
		.order("next_meeting_date", { ascending: true, nullsFirst: false });

	if (error) return "Failed to update meeting dates.";
	if (!books || books.length === 0) return null;

	// When oldBase is null (first-ever date being set), delta is 0 — dated books are
	// left unchanged and undated books get filled in from the chain.
	const effectiveOldBase = oldBase ?? newBase;
	const deltaDays = Math.round(
		(newBase.getTime() - effectiveOldBase.getTime()) / (1000 * 60 * 60 * 24),
	);

	let prevEffective = effectiveOldBase;
	const updates: Array<{ id: string; date: Date }> = [];

	for (const book of books) {
		const effectiveOldDate = book.next_meeting_date
			? parseDateString(book.next_meeting_date)
			: addDays(prevEffective, MEETING_INTERVAL_DAYS);
		updates.push({ id: book.id, date: addDays(effectiveOldDate, deltaDays) });
		prevEffective = effectiveOldDate;
	}

	const results = await Promise.all(
		updates.map(({ id, date }) => updateMeetingDate(id, date)),
	);
	return results.find(Boolean) ?? null;
}

export async function markAsTBR(bookId: string): Promise<string | null> {
	const { error } = await supabase
		.from("books")
		.update({ status: "tbr", date_started: null, next_meeting_date: null })
		.eq("id", bookId);

	return error ? "Failed to update. Please try again." : null;
}

export async function deleteBook(bookId: string): Promise<string | null> {
	const { error } = await supabase.from("books").delete().eq("id", bookId);
	return error ? "Failed to delete. Please try again." : null;
}

export async function fetchExcitementWeights(bookIds: string[]): Promise<Map<string, number>> {
	const { data } = await supabase
		.from("excitement_votes")
		.select("book_id, rating")
		.in("book_id", bookIds);

	const map = new Map<string, number>();
	if (!data) return map;

	const totals = new Map<string, { sum: number; count: number }>();
	for (const row of data) {
		const entry = totals.get(row.book_id) ?? { sum: 0, count: 0 };
		entry.sum += row.rating;
		entry.count += 1;
		totals.set(row.book_id, entry);
	}
	for (const [bookId, { sum, count }] of totals) {
		// avg_rating × log(votes + 1): log dampens vote-count advantage; floor of 1 keeps every book selectable
		map.set(bookId, Math.max(1, (sum / count) * Math.log(count + 1)));
	}
	return map;
}
