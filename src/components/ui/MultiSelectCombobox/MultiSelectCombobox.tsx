'use client';

import { KeyboardEvent, ReactNode, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, Minus, X } from 'lucide-react';
import MarcaObligatoria from '../MarcaObligatoria/MarcaObligatoria';
import styles from './MultiSelectCombobox.module.css';

export interface MultiSelectOption {
  value: string;
  label: string;
}

interface MultiSelectComboboxProps {
  label?: ReactNode;
  icon?: ReactNode;
  options: MultiSelectOption[];
  value: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
  allLabel?: string;
  emptyMessage?: string;
  disabled?: boolean;
  loading?: boolean;
  required?: boolean;
  tabIndex?: number;
}

export default function MultiSelectCombobox({
  label,
  icon,
  options,
  value,
  onChange,
  placeholder = 'Todos',
  allLabel = 'Todos',
  emptyMessage = 'Sin resultados',
  disabled,
  loading,
  required,
  tabIndex,
}: MultiSelectComboboxProps) {
  const inputId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const wasOpenRef = useRef(false);

  const selectedSet = useMemo(() => new Set(value), [value]);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, query]);

  const allFilteredSelected =
    filteredOptions.length > 0 && filteredOptions.every((o) => selectedSet.has(o.value));
  const someFilteredSelected =
    !allFilteredSelected && filteredOptions.some((o) => selectedSet.has(o.value));

  const displaySummary = useMemo(() => {
    if (value.length === 0) return '';
    if (value.length === 1) {
      return options.find((o) => o.value === value[0])?.label ?? value[0];
    }
    if (options.length > 0 && options.every((o) => selectedSet.has(o.value))) {
      return `${allLabel} (${options.length})`;
    }
    return `${value.length} seleccionados`;
  }, [value, options, selectedSet, allLabel]);

  useEffect(() => {
    if (!isOpen) setQuery('');
  }, [isOpen]);

  useEffect(() => {
    setHighlightedIndex(0);
  }, [query, isOpen]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (isOpen && listRef.current) {
      const el = listRef.current.children[highlightedIndex] as HTMLElement | undefined;
      el?.scrollIntoView?.({ block: 'nearest' });
    }
  }, [highlightedIndex, isOpen]);

  const toggleOption = (optionValue: string) => {
    if (selectedSet.has(optionValue)) {
      onChange(value.filter((v) => v !== optionValue));
    } else {
      onChange([...value, optionValue]);
    }
  };

  const handleToggleAll = () => {
    if (filteredOptions.length === 0) return;
    if (allFilteredSelected) {
      const filteredSet = new Set(filteredOptions.map((o) => o.value));
      onChange(value.filter((v) => !filteredSet.has(v)));
    } else {
      const next = new Set(value);
      filteredOptions.forEach((o) => next.add(o.value));
      // Mantener orden consistente con `options`
      onChange(options.filter((o) => next.has(o.value)).map((o) => o.value));
    }
  };

  const handleMouseDown = () => {
    wasOpenRef.current = isOpen;
  };

  const handleClick = () => {
    if (disabled || loading) return;
    setIsOpen(!wasOpenRef.current);
  };

  // Índice 0 es "Seleccionar todo / Deseleccionar todo" cuando hay opciones filtradas.
  const totalNavigable = filteredOptions.length > 0 ? filteredOptions.length + 1 : 0;

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        return;
      }
      if (totalNavigable > 0) {
        setHighlightedIndex((i) => Math.min(i + 1, totalNavigable - 1));
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (totalNavigable > 0) {
        setHighlightedIndex((i) => Math.max(i - 1, 0));
      }
    } else if (e.key === 'Enter') {
      if (isOpen && totalNavigable > 0) {
        e.preventDefault();
        if (highlightedIndex === 0) {
          handleToggleAll();
        } else {
          const target = filteredOptions[highlightedIndex - 1];
          if (target) toggleOption(target.value);
        }
      }
    } else if (e.key === 'Escape' || e.key === 'Tab') {
      setIsOpen(false);
    }
  };

  const hasClearButton = !disabled && !loading && (isOpen ? query.length > 0 : value.length > 0);

  return (
    <div className={styles.comboboxGroup} ref={containerRef}>
      {label && (
        <label htmlFor={inputId}>
          {label}
          {required && <MarcaObligatoria />}
        </label>
      )}
      <div className={styles.inputWrapper}>
        {icon && <span className={styles.iconBadge}>{icon}</span>}
        <input
          ref={inputRef}
          type="text"
          className={`${styles.input} ${icon ? styles.inputWithIcon : ''} ${
            hasClearButton ? styles.inputWithClear : ''
          }`}
          value={isOpen ? query : displaySummary}
          placeholder={loading ? 'Cargando...' : isOpen ? 'Buscar...' : placeholder}
          disabled={disabled || loading}
          tabIndex={tabIndex}
          onFocus={() => setIsOpen(true)}
          onMouseDown={handleMouseDown}
          onClick={handleClick}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          role="combobox"
          id={inputId}
          aria-required={required || undefined}
          aria-expanded={isOpen}
          aria-autocomplete="list"
          aria-multiselectable="true"
        />
        {hasClearButton && (
          <button
            type="button"
            className={styles.clearButton}
            aria-label={isOpen ? 'Limpiar búsqueda' : 'Limpiar selección'}
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (isOpen) {
                setQuery('');
              } else {
                onChange([]);
              }
            }}
          >
            <X size={13} />
          </button>
        )}
        <svg
          className={`${styles.chevron} ${isOpen ? styles.chevronOpen : ''}`}
          width="10"
          height="6"
          viewBox="0 0 10 6"
          fill="none"
        >
          <path
            d="M1 1L5 5L9 1"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {isOpen && !disabled && !loading && (
        <ul
          className={styles.optionsList}
          ref={listRef}
          role="listbox"
          aria-multiselectable="true"
        >
          {filteredOptions.length === 0 ? (
            <li className={styles.emptyOption}>{emptyMessage}</li>
          ) : (
            <>
              <li
                role="option"
                aria-selected={allFilteredSelected}
                className={`${styles.option} ${styles.selectAllOption} ${
                  highlightedIndex === 0 ? styles.highlighted : ''
                }`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleToggleAll();
                }}
                onMouseEnter={() => setHighlightedIndex(0)}
              >
                <span
                  className={`${styles.checkbox} ${
                    allFilteredSelected
                      ? styles.checkboxChecked
                      : someFilteredSelected
                      ? styles.checkboxIndeterminate
                      : ''
                  }`}
                  aria-hidden="true"
                >
                  {allFilteredSelected ? (
                    <Check size={12} strokeWidth={3} />
                  ) : someFilteredSelected ? (
                    <Minus size={12} strokeWidth={3} />
                  ) : null}
                </span>
                <span className={styles.selectAllLabel}>
                  {allFilteredSelected ? 'Deseleccionar todo' : 'Seleccionar todo'}
                </span>
              </li>
              {filteredOptions.map((option, index) => {
                const isSelected = selectedSet.has(option.value);
                const navIndex = index + 1;
                return (
                  <li
                    key={option.value}
                    role="option"
                    aria-selected={isSelected}
                    className={`${styles.option} ${
                      navIndex === highlightedIndex ? styles.highlighted : ''
                    } ${isSelected ? styles.selected : ''}`}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      toggleOption(option.value);
                    }}
                    onMouseEnter={() => setHighlightedIndex(navIndex)}
                  >
                    <span
                      className={`${styles.checkbox} ${
                        isSelected ? styles.checkboxChecked : ''
                      }`}
                      aria-hidden="true"
                    >
                      {isSelected && <Check size={12} strokeWidth={3} />}
                    </span>
                    <span className={styles.optionLabel}>{option.label}</span>
                  </li>
                );
              })}
            </>
          )}
        </ul>
      )}
    </div>
  );
}
