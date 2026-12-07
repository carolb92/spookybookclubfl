import React from "react";

export default function SectionLabel({
	children,
}: {
	children: React.ReactNode;
}) {
	return (
		<h2 className="mb-6 font-section text-3xl font-semibold tracking-widest uppercase text-(--spooky-crimson) text-center">
			{children}
		</h2>
	);
}
