import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { createPortal } from 'react-dom'
import {
  X,
  ArrowUpCircle,
  ArrowDownCircle,
  CreditCard,
  Calendar,
  FileText,
  AlertCircle,
} from 'lucide-react'
import { useFinanceStore } from '../store/useFinanceStore'
import { parseAmount } from '../utils/format'
import { CategoryIcon } from './CategoryIcon'
import { useLockBodyScroll } from '../hooks/useLockBodyScroll'
import telegramAPI from '../telegram/telegram'
import type { TxType } from '../types'

interface AddTransactionSheetProps {
  open: boolean
  onClose: () => void
}

const getLocalDate = (): string => {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

export const AddTransactionSheet: React.FC<AddTransactionSheetProps> = ({ open, onClose }) => {
  const { addTransaction, categories } = useFinanceStore()

  const [type, setType] = useState<TxType>('expense')
  const [amount, setAmount] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [date, setDate] = useState(getLocalDate)
  const [note, setNote] = useState('')
  const [errors, setErrors] = useState<{ amount?: string }>({})

  useLockBodyScroll(open)

  useEffect(() => {
    if (open) setDate(getLocalDate())
  }, [open])

  // Filter categories by type
  const filteredCategories = categories.filter((cat) => cat.type === type)

  // Set default category when type changes or form opens
  useEffect(() => {
    const defaultCategory = filteredCategories[0]
    if (
      defaultCategory &&
      (!categoryId || !filteredCategories.some((cat) => cat.id === categoryId))
    ) {
      setCategoryId(defaultCategory.id)
    }
  }, [type, filteredCategories, categoryId])

  // Initialize category when form opens
  useEffect(() => {
    if (open && !categoryId) {
      const defaultCategory = filteredCategories[0]
      if (defaultCategory) {
        setCategoryId(defaultCategory.id)
      }
    }
  }, [open, categoryId, filteredCategories])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const handleSubmit = () => {
    const newErrors: { amount?: string } = {}

    // Validate amount
    const parsedAmount = parseAmount(amount)
    if (parsedAmount <= 0) {
      newErrors.amount = 'Введите корректную сумму'
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors)
      telegramAPI.notification('error')
      return
    }

    // Add transaction
    addTransaction({
      type,
      amount: parsedAmount,
      categoryId,
      date,
      note: note.trim(),
    })

    telegramAPI.notification('success')
    handleClose()
  }

  const handleClose = () => {
    // Reset form
    setType('expense')
    setAmount('')
    setCategoryId('')
    setDate(getLocalDate())
    setNote('')
    setErrors({})
    onClose()
  }

  const handleTypeChange = (newType: TxType) => {
    telegramAPI.selectionChanged()
    setType(newType)
    // Reset category when type changes
    setCategoryId('')
  }

  if (!open) return null

  const overlayVariants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1 },
    exit: { opacity: 0 },
  }

  const sheetVariants = {
    hidden: { y: '100%', opacity: 0 },
    visible: {
      y: 0,
      opacity: 1,
      transition: {
        type: 'spring' as const,
        damping: 30,
        stiffness: 300,
      },
    },
    exit: {
      y: '100%',
      opacity: 0,
      transition: {
        duration: 0.3,
        ease: 'easeInOut' as const,
      },
    },
  }

  const contentVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        delay: 0.1,
        staggerChildren: 0.1,
      },
    },
  }

  const itemVariants = {
    hidden: { opacity: 0, y: 10 },
    visible: { opacity: 1, y: 0 },
  }

  const sheet = (
    <AnimatePresence>
      {/* Overlay */}
      <motion.div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[1000] touch-manipulation"
        variants={overlayVariants}
        initial="hidden"
        animate="visible"
        exit="exit"
        onClick={(e) => {
          if (e.target === e.currentTarget) handleClose()
        }}
      />

      {/* Sheet */}
      <motion.div
        className="fixed bottom-0 left-0 right-0 z-[1001]"
        variants={sheetVariants}
        initial="hidden"
        animate="visible"
        exit="exit"
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="transaction-sheet-title"
          className="
            w-full rounded-t-3xl
            bg-[var(--tg-theme-bg-color,#101010)]
            text-[var(--tg-theme-text-color,#fff)]
            shadow-2xl
            max-h-[min(92dvh,720px)]
            h-auto
            scroll-y-touch
            p-6
            pt-3
            glass-card
          "
          style={{
            paddingBottom: 'calc(16px + env(safe-area-inset-bottom))',
          }}
        >
          <motion.div variants={contentVariants} initial="hidden" animate="visible">
            {/* Handle bar */}
            <motion.div
              className="w-16 h-1.5 bg-white/30 rounded-full mx-auto mb-8"
              variants={itemVariants}
            />

            {/* Header */}
            <motion.div className="flex items-center justify-between mb-8" variants={itemVariants}>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center shadow-lg">
                  <CreditCard size={24} className="text-white" />
                </div>
                <h2
                  id="transaction-sheet-title"
                  className="text-2xl font-bold text-[var(--tg-theme-text-color)]"
                >
                  Новая операция
                </h2>
              </div>
              <motion.button
                onClick={handleClose}
                aria-label="Закрыть окно новой операции"
                className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <X size={20} className="text-[var(--tg-theme-hint-color)]" />
              </motion.button>
            </motion.div>

            {/* Type selector */}
            <motion.div className="mb-8" variants={itemVariants}>
              <label className="block text-sm text-[var(--tg-theme-hint-color)] font-medium mb-4 uppercase tracking-wide">
                Тип операции
              </label>
              <div className="grid grid-cols-2 gap-4">
                <motion.button
                  onClick={() => handleTypeChange('expense')}
                  aria-pressed={type === 'expense'}
                  className={`p-4 rounded-2xl min-h-[48px] flex items-center justify-center space-x-3 transition-all duration-300 ${
                    type === 'expense'
                      ? 'bg-gradient-to-br from-red-500 to-red-600 text-white shadow-lg'
                      : 'bg-white/10 hover:bg-white/15 text-[var(--tg-theme-text-color)]'
                  }`}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <ArrowDownCircle size={24} />
                  <span className="font-semibold">Расход</span>
                </motion.button>
                <motion.button
                  onClick={() => handleTypeChange('income')}
                  aria-pressed={type === 'income'}
                  className={`p-4 rounded-2xl min-h-[48px] flex items-center justify-center space-x-3 transition-all duration-300 ${
                    type === 'income'
                      ? 'bg-gradient-to-br from-green-500 to-green-600 text-white shadow-lg'
                      : 'bg-white/10 hover:bg-white/15 text-[var(--tg-theme-text-color)]'
                  }`}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <ArrowUpCircle size={24} />
                  <span className="font-semibold">Доход</span>
                </motion.button>
              </div>
            </motion.div>

            {/* Amount input */}
            <motion.div className="mb-8" variants={itemVariants}>
              <label
                htmlFor="transaction-amount"
                className="block text-sm text-[var(--tg-theme-hint-color)] font-medium mb-4 uppercase tracking-wide"
              >
                Сумма <span className="text-red-400">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  inputMode="decimal"
                  id="transaction-amount"
                  aria-required="true"
                  aria-invalid={Boolean(errors.amount)}
                  aria-describedby={errors.amount ? 'transaction-amount-error' : undefined}
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value)
                    setErrors({})
                  }}
                  placeholder="0"
                  className={`w-full p-6 text-4xl font-bold text-center bg-white/10 rounded-2xl border-2 transition-all duration-300 
                              placeholder:text-[var(--tg-theme-hint-color)]/40 focus:border-blue-400 focus:outline-none text-[var(--tg-theme-text-color)] ${
                                errors.amount
                                  ? 'border-red-400 focus:border-red-400'
                                  : 'border-transparent'
                              }`}
                  autoFocus
                />
                <div className="absolute right-6 top-1/2 transform -translate-y-1/2 text-[var(--tg-theme-hint-color)] text-2xl font-medium">
                  ₽
                </div>
              </div>
              <AnimatePresence>
                {errors.amount && (
                  <motion.div
                    id="transaction-amount-error"
                    role="alert"
                    className="flex items-center gap-2 mt-3 text-red-400 text-sm"
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                  >
                    <AlertCircle size={16} />
                    <span>{errors.amount}</span>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>

            {/* Category selector */}
            <motion.div className="mb-8" variants={itemVariants}>
              <label className="block text-sm text-[var(--tg-theme-hint-color)] font-medium mb-4 uppercase tracking-wide">
                Категория <span className="text-red-400">*</span>
              </label>
              <div className="grid grid-cols-2 gap-3 max-h-48 overflow-y-auto">
                {filteredCategories.map((category) => (
                  <motion.button
                    key={category.id}
                    aria-pressed={categoryId === category.id}
                    onClick={() => {
                      telegramAPI.selectionChanged()
                      setCategoryId(category.id)
                    }}
                    className={`p-4 rounded-2xl flex items-center space-x-3 transition-all duration-300 min-h-[48px] ${
                      categoryId === category.id
                        ? 'bg-white/20 border-2 border-blue-400/50 shadow-lg'
                        : 'bg-white/10 hover:bg-white/15'
                    }`}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                        categoryId === category.id ? 'bg-blue-400/20' : 'bg-white/10'
                      }`}
                    >
                      <CategoryIcon icon={category.icon} size={20} color={category.color} />
                    </div>
                    <span className="font-medium text-sm text-[var(--tg-theme-text-color)]">
                      {category.name}
                    </span>
                  </motion.button>
                ))}
              </div>
            </motion.div>

            {/* Date input */}
            <motion.div className="mb-8" variants={itemVariants}>
              <label
                htmlFor="transaction-date"
                className="block text-sm text-[var(--tg-theme-hint-color)] font-medium mb-4 uppercase tracking-wide"
              >
                Дата
              </label>
              <div className="relative">
                <input
                  type="date"
                  id="transaction-date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full p-4 bg-white/10 rounded-2xl border-2 border-transparent focus:border-blue-400 
                           focus:outline-none transition-all duration-300 text-[var(--tg-theme-text-color)]"
                />
                <Calendar
                  size={20}
                  className="absolute right-4 top-1/2 transform -translate-y-1/2 text-[var(--tg-theme-hint-color)] pointer-events-none"
                />
              </div>
            </motion.div>

            {/* Note input */}
            <motion.div className="mb-10" variants={itemVariants}>
              <label
                htmlFor="transaction-note"
                className="block text-sm text-[var(--tg-theme-hint-color)] font-medium mb-4 uppercase tracking-wide"
              >
                Комментарий
              </label>
              <div className="relative">
                <textarea
                  id="transaction-note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Добавьте описание (необязательно)"
                  rows={3}
                  className="w-full p-4 bg-white/10 rounded-2xl border-2 border-transparent focus:border-blue-400 
                           focus:outline-none transition-all duration-300 resize-none text-[var(--tg-theme-text-color)] 
                           placeholder:text-[var(--tg-theme-hint-color)]/40"
                />
                <FileText
                  size={20}
                  className="absolute right-4 top-4 text-[var(--tg-theme-hint-color)] pointer-events-none"
                />
              </div>
            </motion.div>

            {/* Action buttons */}
            <motion.div className="grid grid-cols-2 gap-4" variants={itemVariants}>
              <motion.button
                onClick={handleClose}
                className="p-4 rounded-2xl bg-white/10 hover:bg-white/15 text-[var(--tg-theme-text-color)] font-semibold 
                         transition-all duration-300 min-h-[48px]"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                Отмена
              </motion.button>
              <motion.button
                onClick={handleSubmit}
                disabled={!amount || !categoryId}
                className={`p-4 rounded-2xl font-semibold transition-all duration-300 min-h-[48px] ${
                  amount && categoryId
                    ? 'bg-gradient-to-br from-blue-500 to-purple-600 text-white shadow-lg hover:shadow-xl'
                    : 'bg-white/20 text-[var(--tg-theme-hint-color)]/50 cursor-not-allowed'
                }`}
                whileHover={amount && categoryId ? { scale: 1.02 } : {}}
                whileTap={amount && categoryId ? { scale: 0.98 } : {}}
              >
                Сохранить
              </motion.button>
            </motion.div>
          </motion.div>
        </div>
      </motion.div>
    </AnimatePresence>
  )

  return createPortal(sheet, document.body)
}
