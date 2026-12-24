import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { History, Edit3, Download, FileDown, Trash2, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/services/api";
import { formatDate } from "@/lib/utils";
import type { GeneratedResumeRecord } from "@/types";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export function HistoryPage() {
  const [items, setItems] = useState<GeneratedResumeRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .listHistory()
      .then(setItems)
      .catch((err) => toast.error(err?.message || "Failed to load history."))
      .finally(() => setLoading(false));
  }, []);

  const handleDelete = async (id: number) => {
    try {
      await api.deleteHistory(id);
      setItems((prev) => prev.filter((x) => x.id !== id));
      toast.success("Tailored resume removed from history.");
    } catch (err: any) {
      toast.error(err?.message || "Delete failed.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Resume History</h1>
          <p className="text-sm text-slate-500 mt-1">
            Every tailored resume version is saved separately so older versions are never overwritten.
          </p>
        </div>
        <Link to="/analyze">
          <Button variant="gradient" size="sm">
            <Sparkles className="h-4 w-4" /> New Tailored Version
          </Button>
        </Link>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
        </div>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center text-slate-500">
            <History className="h-10 w-10 mx-auto text-slate-300 mb-3" />
            No generated resumes yet. Run a match analysis and generate your first tailored resume.
          </CardContent>
        </Card>
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {items.map((item) => (
            <Card key={item.id} className="hover:border-indigo-200 transition-colors">
              <CardContent className="p-6 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-slate-900 text-base">{item.title}</h3>
                    <p className="text-xs text-slate-400 mt-1">
                      Updated {formatDate(item.updated_at)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Badge variant="purple">v{item.version_number}</Badge>
                    <Badge variant="neutral" className="capitalize">
                      {item.template_name}
                    </Badge>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                  <Link to={`/editor/${item.id}`}>
                    <Button size="sm" variant="default">
                      <Edit3 className="h-3.5 w-3.5" /> View / Edit
                    </Button>
                  </Link>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      void api
                        .exportFile(item.id, "pdf", item.title)
                        .then(() => toast.success("PDF exported!"))
                        .catch((e) => toast.error(e.message))
                    }
                  >
                    <Download className="h-3.5 w-3.5" /> PDF
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      void api
                        .exportFile(item.id, "docx", item.title)
                        .then(() => toast.success("DOCX exported!"))
                        .catch((e) => toast.error(e.message))
                    }
                  >
                    <FileDown className="h-3.5 w-3.5" /> DOCX
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 ml-auto"
                    onClick={() => void handleDelete(item.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
