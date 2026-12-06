"use client";

import { useState } from "react";

import { LguSearch, LGU_SEARCH_MIN_QUERY, type LguOption } from "@/components/ui";
import { useLguSearch } from "@/lib/api/hooks";
import { useDebouncedValue } from "@/lib/hooks";

/** LguSearch backed by GET /lgus?q= (name, province or PSGC prefix), debounced while typing. */
export function LguSearchBox({ onSelect }: { onSelect: (lgu: LguOption) => void }) {
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query);
  const { data, isLoading } = useLguSearch(debouncedQuery.length >= LGU_SEARCH_MIN_QUERY ? debouncedQuery : "");
  const pending = isLoading || debouncedQuery !== query;

  return <LguSearch results={data ?? []} loading={pending} onQueryChange={setQuery} onSelect={onSelect} />;
}
