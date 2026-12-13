import React from 'react'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'

export function DataTable({
  columns = [],
  data = [],
  isLoading = false,
  emptyTitle = 'No records found',
  emptyDescription = 'Try adjusting your search or filter parameters.',
  mobileCards = true,
  onRowClick
}) {
  if (isLoading) {
    return (
      <div className="space-y-2 p-2">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    )
  }

  if (!data || data.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />
  }

  return (
    <Table className={mobileCards ? 'stacked-table' : undefined}>
      <TableHeader>
        <TableRow>
          {columns.map((col, index) => (
            <TableHead key={col.key || index} className={col.headerClassName}>
              {col.header}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {data.map((row, rowIndex) => (
          <TableRow
            key={row.id || row.instalment_id || row.membership_id || rowIndex}
            onClick={() => onRowClick && onRowClick(row)}
            className={onRowClick ? 'cursor-pointer' : ''}
          >
            {columns.map((col, colIndex) => (
              <TableCell data-label={mobileCards && typeof col.header === 'string' ? col.header : undefined} data-field={mobileCards ? col.accessorKey : undefined} key={col.key || colIndex} className={col.cellClassName}>
                {col.render ? col.render(row) : row[col.accessorKey]}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
