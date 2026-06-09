import { useState } from 'react';
import {
    useReactTable,
    getCoreRowModel,
    getSortedRowModel,
    getFilteredRowModel,
    getPaginationRowModel,
    flexRender,
    ColumnDef,
    SortingState,
} from '@tanstack/react-table';
import { ArrowUp, ArrowDown, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { cn } from '../../lib/utils';

interface DataTableProps<T> {
    columns: ColumnDef<T, any>[];
    data: T[];
    onRowClick?: (row: T) => void;
    placeholder?: string;
    searchableColumn?: string;
    searchPlaceholder?: string;
    className?: string;
}

export function DataTable<T>({
    columns,
    data,
    onRowClick,
    placeholder = 'No rows to display.',
    searchableColumn,
    searchPlaceholder = 'Search...',
    className,
}: DataTableProps<T>) {
    const [sorting, setSorting] = useState<SortingState>([]);
    const [globalFilter, setGlobalFilter] = useState('');

    const table = useReactTable({
        data,
        columns,
        state: {
            sorting,
            globalFilter,
        },
        onSortingChange: setSorting,
        onGlobalFilterChange: setGlobalFilter,
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getFilteredRowModel: getFilteredRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
        initialState: {
            pagination: {
                pageSize: 10,
            },
        },
    });

    return (
        <div className={cn("flex flex-col gap-3 min-h-0", className)}>
            {/* Top row: search filter */}
            {searchableColumn && (
                <div className="flex items-center gap-2 bg-zinc-900/40 border border-glass-border px-3 py-1.5 rounded-lg max-w-sm">
                    <Search size={14} className="text-ash/40" />
                    <input
                        type="text"
                        value={globalFilter}
                        onChange={(e) => setGlobalFilter(e.target.value)}
                        placeholder={searchPlaceholder}
                        className="bg-transparent border-none text-xs text-pearl focus:outline-none placeholder-ash/30 w-full"
                    />
                </div>
            )}

            {/* Table wrapper */}
            <div className="flex-1 overflow-x-auto border border-glass-border/40 rounded-xl bg-zinc-900/10 backdrop-blur min-w-full scrollbar-thin">
                <table className="min-w-full border-collapse text-left text-pearl text-sm leading-normal">
                    <thead className="bg-zinc-950/40 text-ash text-xs font-semibold select-none border-b border-glass-border/60">
                        {table.getHeaderGroups().map((headerGroup) => (
                            <tr key={headerGroup.id}>
                                {headerGroup.headers.map((header) => {
                                    const canSort = header.column.getCanSort();
                                    const sorted = header.column.getIsSorted();
                                    return (
                                        <th
                                            key={header.id}
                                            onClick={header.column.getToggleSortingHandler()}
                                            className={cn(
                                                "p-4 font-display uppercase tracking-wider",
                                                canSort && "cursor-pointer hover:bg-white/5 select-none transition-colors"
                                            )}
                                        >
                                            <div className="flex items-center gap-1.5">
                                                {header.isPlaceholder
                                                    ? null
                                                    : flexRender(header.column.columnDef.header, header.getContext())}
                                                {sorted === 'asc' && <ArrowUp size={12} className="text-indigo-400" />}
                                                {sorted === 'desc' && <ArrowDown size={12} className="text-indigo-400" />}
                                            </div>
                                        </th>
                                    );
                                })}
                            </tr>
                        ))}
                    </thead>
                    <tbody className="divide-y divide-glass-border/20">
                        {table.getRowModel().rows.length > 0 ? (
                            table.getRowModel().rows.map((row) => (
                                <tr
                                    key={row.id}
                                    onClick={() => onRowClick && onRowClick(row.original)}
                                    className={cn(
                                        "bg-midnight/10 border-b border-glass-border/20 transition-all duration-150",
                                        onRowClick ? "cursor-pointer hover:bg-indigo-500/5 hover:border-indigo-500/10" : ""
                                    )}
                                >
                                    {row.getVisibleCells().map((cell) => (
                                        <td key={cell.id} className="p-4 text-pearl align-middle">
                                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                        </td>
                                    ))}
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan={columns.length} className="p-8 text-center text-ash/40 italic">
                                    {placeholder}
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Pagination Controls */}
            {table.getPageCount() > 1 && (
                <div className="flex items-center justify-between p-2 text-xs text-ash flex-shrink-0">
                    <div className="flex items-center gap-2">
                        <span>
                            Page <strong>{table.getState().pagination.pageIndex + 1}</strong> of{' '}
                            <strong>{table.getPageCount()}</strong>
                        </span>
                        <span className="text-ash/40">|</span>
                        <div className="flex items-center gap-1">
                            <span>Show</span>
                            <select
                                value={table.getState().pagination.pageSize}
                                onChange={(e) => {
                                    table.setPageSize(Number(e.target.value));
                                }}
                                className="bg-zinc-900 border border-glass-border rounded px-1.5 py-0.5 text-pearl focus:outline-none"
                            >
                                {[5, 10, 20, 50].map((pageSize) => (
                                    <option key={pageSize} value={pageSize}>
                                        {pageSize}
                                    </option>
                                ))}
                            </select>
                            <span>rows</span>
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                        <button
                            type="button"
                            onClick={() => table.previousPage()}
                            disabled={!table.getCanPreviousPage()}
                            className={cn(
                                "p-1.5 rounded-lg border border-glass-border transition-colors interactive",
                                !table.getCanPreviousPage()
                                    ? "opacity-40 cursor-not-allowed"
                                    : "hover:bg-white/5 text-pearl"
                            )}
                        >
                            <ChevronLeft size={14} />
                        </button>
                        <button
                            type="button"
                            onClick={() => table.nextPage()}
                            disabled={!table.getCanNextPage()}
                            className={cn(
                                "p-1.5 rounded-lg border border-glass-border transition-colors interactive",
                                !table.getCanNextPage()
                                    ? "opacity-40 cursor-not-allowed"
                                    : "hover:bg-white/5 text-pearl"
                            )}
                        >
                            <ChevronRight size={14} />
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
