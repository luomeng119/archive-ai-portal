"use client";

import { useState } from "react";
import { Search, ArrowRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onSearch: (query: string) => void;
  placeholder?: string;
  size?: "default" | "large";
}

export default function SearchBar({
  value,
  onChange,
  onSearch,
  placeholder = "输入关键词搜索...",
  size = "default",
}: SearchBarProps) {
  const [isFocused, setIsFocused] = useState(false);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      onSearch(value);
    }
  };

  const height = size === "large" ? "h-14" : "h-12";

  return (
    <div
      className={`relative flex items-center gap-2 rounded-lg border-2 transition-colors ${
        isFocused ? "border-primary ring-2 ring-ring/20" : "border-input"
      } bg-white p-1`}
    >
      <Search className="ml-3 h-5 w-5 text-muted-foreground flex-shrink-0" />
      <Input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        placeholder={placeholder}
        className={`flex-1 border-0 shadow-none focus-visible:ring-0 ${height} text-base`}
      />
      <Button
        onClick={() => onSearch(value)}
        size={size === "large" ? "lg" : "default"}
        className="mr-1 rounded-md bg-green-600 hover:bg-green-700"
      >
        搜索
        <ArrowRight className="ml-2 h-4 w-4" />
      </Button>
    </div>
  );
}
