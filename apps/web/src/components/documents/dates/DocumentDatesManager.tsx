"use client";

import { useState } from "react";
import { Calendar, Plus, X, Edit2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
import { parseDate } from "@/lib/baseUtils";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

export interface DocumentDateInput {
  id?: string;
  label: string;
  date: string;
}

interface DocumentDatesManagerProps {
  dates: DocumentDateInput[];
  onChange: (dates: DocumentDateInput[]) => void;
  disabled?: boolean;
}

export function DocumentDatesManager({
  dates,
  onChange,
  disabled = false,
}: DocumentDatesManagerProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newLabel, setNewLabel] = useState("");
  const [newDate, setNewDate] = useState("");

  const handleAdd = () => {
    if (!newLabel.trim() || !newDate) return;

    onChange([
      ...dates,
      {
        label: newLabel.trim(),
        date: newDate,
      },
    ]);

    setNewLabel("");
    setNewDate("");
    setIsAdding(false);
  };

  const handleEdit = (index: number) => {
    const dateToEdit = dates[index];
    setEditingId(dateToEdit.id || `temp-${index}`);
    setNewLabel(dateToEdit.label);
    setNewDate(dateToEdit.date);
  };

  const handleSaveEdit = (index: number) => {
    if (!newLabel.trim() || !newDate) return;

    const updatedDates = [...dates];
    updatedDates[index] = {
      ...updatedDates[index],
      label: newLabel.trim(),
      date: newDate,
    };
    onChange(updatedDates);

    setEditingId(null);
    setNewLabel("");
    setNewDate("");
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setNewLabel("");
    setNewDate("");
  };

  const handleRemove = (index: number) => {
    onChange(dates.filter((_, i) => i !== index));
  };

  const handleCancel = () => {
    setIsAdding(false);
    setNewLabel("");
    setNewDate("");
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Label className="flex items-center gap-2">
          <Calendar className="h-4 w-4" />
          Datas Importantes
        </Label>
        {!isAdding && !editingId && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsAdding(true)}
            disabled={disabled}
          >
            <Plus className="h-4 w-4 mr-1" />
            Adicionar Data
          </Button>
        )}
      </div>

      {/* List of existing dates */}
      {dates.length > 0 && (
        <div className="space-y-2">
          {dates.map((date, index) => {
            const dateId = date.id || `temp-${index}`;
            const isEditing = editingId === dateId;

            if (isEditing) {
              return (
                <div
                  key={dateId}
                  className="flex items-start gap-2 p-3 border rounded-md bg-muted/30"
                >
                  <div className="flex-1 space-y-2">
                    <Input
                      value={newLabel}
                      onChange={(e) => setNewLabel(e.target.value)}
                      placeholder="Ex: Data de validade"
                      disabled={disabled}
                    />
                    <DatePicker
                      value={newDate}
                      onChange={setNewDate}
                      disabled={disabled}
                    />
                  </div>
                  <div className="flex gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleSaveEdit(index)}
                      disabled={disabled || !newLabel.trim() || !newDate}
                    >
                      <Check className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleCancelEdit}
                      disabled={disabled}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={dateId}
                className="flex items-center justify-between p-3 border rounded-md hover:bg-muted/50 transition-colors"
              >
                <div className="flex-1">
                  <p className="font-medium text-sm">{date.label}</p>
                  <p className="text-sm text-muted-foreground">
                    {format(parseDate(date.date), "dd 'de' MMMM 'de' yyyy", {
                      locale: ptBR,
                    })}
                  </p>
                </div>
                <div className="flex gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleEdit(index)}
                    disabled={disabled || isAdding || !!editingId}
                  >
                    <Edit2 className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemove(index)}
                    disabled={disabled || isAdding || !!editingId}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add new date form */}
      {isAdding && (
        <div className="space-y-3 p-3 border rounded-md bg-muted/30">
          <div className="space-y-2">
            <Label htmlFor="date-label">Descrição</Label>
            <Input
              id="date-label"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="Ex: Data de validade, Data de assinatura..."
              disabled={disabled}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="date-value">Data</Label>
            <DatePicker
              value={newDate}
              onChange={setNewDate}
              disabled={disabled}
            />
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              onClick={handleAdd}
              disabled={disabled || !newLabel.trim() || !newDate}
            >
              <Check className="h-4 w-4 mr-1" />
              Adicionar
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCancel}
              disabled={disabled}
            >
              Cancelar
            </Button>
          </div>
        </div>
      )}

      {dates.length === 0 && !isAdding && (
        <p className="text-sm text-muted-foreground">
          Nenhuma data importante cadastrada.
        </p>
      )}
    </div>
  );
}
