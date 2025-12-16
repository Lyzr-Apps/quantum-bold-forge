'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Loader2, Download, RefreshCw, Settings, AlertCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

interface CalculationResult {
  architecture: {
    pattern: string
    agent_count: number
    description: string
  }
  components: Array<{
    name: string
    quantity: number
    unit_cost: number
    subtotal: number
  }>
  token_costs: Array<{
    model: string
    input_tokens: number
    output_tokens: number
    cost: number
  }>
  total_cost: number
  confidence: 'Low' | 'Medium' | 'High'
}

const DEFAULT_PROBLEM = 'HR onboarding assistant with policy knowledge base and Slack notifications'

export default function CreditCalculator() {
  const [problemStatement, setProblemStatement] = useState(DEFAULT_PROBLEM)
  const [usageScale, setUsageScale] = useState<'Small' | 'Medium' | 'Large'>('Medium')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<CalculationResult | null>(null)
  const [loadingStep, setLoadingStep] = useState<string>('')
  const [error, setError] = useState<string | null>(null)
  const [showAdjustDialog, setShowAdjustDialog] = useState(false)

  const charCount = problemStatement.length
  const charLimit = 2000

  const handleCalculate = async () => {
    if (!problemStatement.trim()) {
      setError('Please enter a problem statement')
      return
    }

    setLoading(true)
    setError(null)
    setResult(null)

    const steps = [
      'Analyzing requirements...',
      'Designing architecture...',
      'Calculating costs...',
    ]

    try {
      for (let i = 0; i < steps.length; i++) {
        setLoadingStep(steps[i])
        await new Promise((resolve) => setTimeout(resolve, 600))
      }

      const response = await fetch('/api/calculate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          problem_statement: problemStatement,
          usage_scale: usageScale,
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to calculate credits')
      }

      const data = await response.json()
      setResult(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setLoading(false)
      setLoadingStep('')
    }
  }

  const handleExportCSV = () => {
    if (!result) return

    const csvContent = [
      ['Lyzr Credit Calculator Export'],
      [''],
      ['Problem Statement', problemStatement],
      ['Usage Scale', usageScale],
      [''],
      ['Architecture Summary'],
      ['Pattern', result.architecture.pattern],
      ['Agent Count', result.architecture.agent_count],
      ['Description', result.architecture.description],
      [''],
      ['Component Breakdown'],
      ['Component', 'Quantity', 'Unit Cost', 'Subtotal'],
      ...result.components.map((c) => [c.name, c.quantity, `$${c.unit_cost.toFixed(2)}`, `$${c.subtotal.toFixed(2)}`]),
      [''],
      ['Token Costs'],
      ['Model', 'Input Tokens', 'Output Tokens', 'Cost'],
      ...result.token_costs.map((t) => [t.model, t.input_tokens, t.output_tokens, `$${t.cost.toFixed(2)}`]),
      [''],
      ['Total Estimate', `$${result.total_cost.toFixed(2)}`],
      ['Confidence', result.confidence],
    ]
      .map((row) => row.map((cell) => `"${cell}"`).join(','))
      .join('\n')

    const blob = new Blob([csvContent], { type: 'text/csv' })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'credit-calculation.csv'
    a.click()
  }

  const handleExportPDF = async () => {
    if (!result) return

    try {
      const html = generatePDFContent()
      const response = await fetch('/api/generate-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          html,
          filename: 'credit-calculation'
        }),
      })

      if (response.ok) {
        const data = await response.json()
        // Download HTML as fallback, or integrate with html2pdf library
        downloadHTMLAsFile(data.html, 'credit-calculation.html')
      }
    } catch (err) {
      console.error('PDF export failed:', err)
    }
  }

  const downloadHTMLAsFile = (html: string, filename: string) => {
    const blob = new Blob([html], { type: 'text/html' })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    window.URL.revokeObjectURL(url)
  }

  const generatePDFContent = () => {
    if (!result) return ''
    return `
      <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; color: #333; }
            h1 { color: #1a1f36; }
            table { width: 100%; border-collapse: collapse; margin: 20px 0; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            th { background-color: #4f7cff; color: white; }
            .total { font-weight: bold; font-size: 18px; color: #4f7cff; }
          </style>
        </head>
        <body>
          <h1>Lyzr Credit Calculator Report</h1>
          <p><strong>Problem Statement:</strong> ${problemStatement}</p>
          <p><strong>Usage Scale:</strong> ${usageScale}</p>

          <h2>Architecture Summary</h2>
          <p><strong>Pattern:</strong> ${result.architecture.pattern}</p>
          <p><strong>Agent Count:</strong> ${result.architecture.agent_count}</p>
          <p><strong>Description:</strong> ${result.architecture.description}</p>

          <h2>Component Breakdown</h2>
          <table>
            <tr>
              <th>Component</th>
              <th>Quantity</th>
              <th>Unit Cost</th>
              <th>Subtotal</th>
            </tr>
            ${result.components.map((c) => `
              <tr>
                <td>${c.name}</td>
                <td>${c.quantity}</td>
                <td>$${c.unit_cost.toFixed(2)}</td>
                <td>$${c.subtotal.toFixed(2)}</td>
              </tr>
            `).join('')}
          </table>

          <h2>Token Costs</h2>
          <table>
            <tr>
              <th>Model</th>
              <th>Input Tokens</th>
              <th>Output Tokens</th>
              <th>Cost</th>
            </tr>
            ${result.token_costs.map((t) => `
              <tr>
                <td>${t.model}</td>
                <td>${t.input_tokens}</td>
                <td>${t.output_tokens}</td>
                <td>$${t.cost.toFixed(2)}</td>
              </tr>
            `).join('')}
          </table>

          <p class="total">Total Estimated Cost: $${result.total_cost.toFixed(2)}</p>
          <p><strong>Confidence Level:</strong> ${result.confidence}</p>
        </body>
      </html>
    `
  }

  const getConfidenceColor = (confidence: string) => {
    switch (confidence) {
      case 'High':
        return 'bg-green-900 text-green-100 border-green-700'
      case 'Medium':
        return 'bg-yellow-900 text-yellow-100 border-yellow-700'
      case 'Low':
        return 'bg-orange-900 text-orange-100 border-orange-700'
      default:
        return 'bg-gray-700 text-gray-100 border-gray-600'
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#1a1f36] to-[#0f1219] text-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        {/* Header */}
        <div className="mb-8 sm:mb-12">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-8 h-8 sm:w-10 sm:h-10 bg-[#4f7cff] rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-sm sm:text-base">LC</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold text-white">Lyzr Credit Calculator</h1>
          </div>
          <p className="text-gray-400 text-base sm:text-lg">Estimate your agentic app costs</p>
        </div>

        {/* Main Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
          {/* Left Column - Input Section */}
          <div className="lg:col-span-1 space-y-6">
            <Card className="border-gray-700 bg-[#252d45]">
              <CardHeader className="pb-3 sm:pb-4">
                <CardTitle className="text-lg sm:text-xl">Problem Statement</CardTitle>
                <CardDescription className="text-gray-400">Describe your use case</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Textarea
                    value={problemStatement}
                    onChange={(e) => setProblemStatement(e.target.value.slice(0, charLimit))}
                    placeholder="Describe your agentic application..."
                    className="h-24 sm:h-32 bg-[#1a1f36] border-gray-600 text-white placeholder-gray-500 resize-none text-sm sm:text-base"
                    rows={6}
                  />
                  <div className="flex justify-between items-center text-xs sm:text-sm text-gray-400">
                    <span>Character count</span>
                    <span className={charCount > charLimit * 0.9 ? 'text-orange-400' : ''}>
                      {charCount} / {charLimit}
                    </span>
                  </div>
                </div>

                <div className="space-y-3">
                  <label className="text-sm font-medium text-gray-200">Usage Scale</label>
                  <div className="flex gap-2 flex-wrap">
                    {(['Small', 'Medium', 'Large'] as const).map((scale) => (
                      <button
                        key={scale}
                        onClick={() => setUsageScale(scale)}
                        className={cn(
                          'px-3 sm:px-4 py-2 rounded-lg font-medium text-sm transition-all duration-200',
                          usageScale === scale
                            ? 'bg-[#4f7cff] text-white shadow-lg shadow-blue-500/25'
                            : 'bg-[#1a1f36] text-gray-300 border border-gray-600 hover:border-[#4f7cff]'
                        )}
                      >
                        {scale}
                      </button>
                    ))}
                  </div>
                </div>

                {error && (
                  <div className="bg-red-900/30 border border-red-700 rounded-lg p-3 flex gap-2 text-sm">
                    <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                    <p className="text-red-200">{error}</p>
                  </div>
                )}

                <Button
                  onClick={handleCalculate}
                  disabled={loading}
                  className="w-full bg-[#4f7cff] hover:bg-[#3d63dd] text-white font-semibold py-2 sm:py-3 text-sm sm:text-base"
                >
                  {loading ? (
                    <div className="flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{loadingStep}</span>
                    </div>
                  ) : (
                    'Calculate Credits'
                  )}
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Right Column - Results Section */}
          <div className="lg:col-span-2">
            {loading && (
              <Card className="border-gray-700 bg-[#252d45] h-full flex items-center justify-center min-h-96">
                <div className="text-center space-y-4">
                  <Loader2 className="w-12 h-12 animate-spin text-[#4f7cff] mx-auto" />
                  <p className="text-gray-300 text-sm sm:text-base">{loadingStep}</p>
                </div>
              </Card>
            )}

            {!loading && result && (
              <div className="space-y-6">
                {/* Architecture Summary */}
                <Card className="border-gray-700 bg-[#252d45]">
                  <CardHeader>
                    <CardTitle className="text-lg sm:text-xl">Architecture Summary</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-xs sm:text-sm text-gray-400 mb-1">Pattern</p>
                        <p className="font-semibold text-sm sm:text-base">{result.architecture.pattern}</p>
                      </div>
                      <div>
                        <p className="text-xs sm:text-sm text-gray-400 mb-1">Agent Count</p>
                        <p className="font-semibold text-sm sm:text-base">{result.architecture.agent_count}</p>
                      </div>
                    </div>
                    <div>
                      <p className="text-xs sm:text-sm text-gray-400 mb-1">Description</p>
                      <p className="text-gray-200 text-sm">{result.architecture.description}</p>
                    </div>
                  </CardContent>
                </Card>

                {/* Component Breakdown Table */}
                <Card className="border-gray-700 bg-[#252d45]">
                  <CardHeader>
                    <CardTitle className="text-lg sm:text-xl">Component Breakdown</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow className="border-gray-700 hover:bg-transparent">
                            <TableHead className="text-gray-300 text-xs sm:text-sm">Component</TableHead>
                            <TableHead className="text-gray-300 text-xs sm:text-sm text-right">Quantity</TableHead>
                            <TableHead className="text-gray-300 text-xs sm:text-sm text-right">Unit Cost</TableHead>
                            <TableHead className="text-gray-300 text-xs sm:text-sm text-right">Subtotal</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {result.components.map((component, idx) => (
                            <TableRow
                              key={idx}
                              className={cn(
                                'border-gray-700 transition-colors',
                                idx % 2 === 0 ? 'bg-[#1a1f36]' : 'bg-[#252d45]'
                              )}
                            >
                              <TableCell className="text-gray-200 text-xs sm:text-sm font-medium">{component.name}</TableCell>
                              <TableCell className="text-gray-300 text-xs sm:text-sm text-right">{component.quantity}</TableCell>
                              <TableCell className="text-gray-300 text-xs sm:text-sm text-right font-mono">
                                ${component.unit_cost.toFixed(2)}
                              </TableCell>
                              <TableCell className="text-gray-200 text-xs sm:text-sm text-right font-mono font-semibold">
                                ${component.subtotal.toFixed(2)}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </CardContent>
                </Card>

                {/* Token Costs */}
                <Card className="border-gray-700 bg-[#252d45]">
                  <CardHeader>
                    <CardTitle className="text-lg sm:text-xl">Token Costs</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow className="border-gray-700 hover:bg-transparent">
                            <TableHead className="text-gray-300 text-xs sm:text-sm">Model</TableHead>
                            <TableHead className="text-gray-300 text-xs sm:text-sm text-right">Input Tokens</TableHead>
                            <TableHead className="text-gray-300 text-xs sm:text-sm text-right">Output Tokens</TableHead>
                            <TableHead className="text-gray-300 text-xs sm:text-sm text-right">Cost</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {result.token_costs.map((token, idx) => (
                            <TableRow
                              key={idx}
                              className={cn(
                                'border-gray-700 transition-colors',
                                idx % 2 === 0 ? 'bg-[#1a1f36]' : 'bg-[#252d45]'
                              )}
                            >
                              <TableCell className="text-gray-200 text-xs sm:text-sm font-medium">{token.model}</TableCell>
                              <TableCell className="text-gray-300 text-xs sm:text-sm text-right font-mono">
                                {token.input_tokens.toLocaleString()}
                              </TableCell>
                              <TableCell className="text-gray-300 text-xs sm:text-sm text-right font-mono">
                                {token.output_tokens.toLocaleString()}
                              </TableCell>
                              <TableCell className="text-gray-200 text-xs sm:text-sm text-right font-mono font-semibold">
                                ${token.cost.toFixed(2)}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </CardContent>
                </Card>

                {/* Total Estimate */}
                <Card className="border-[#4f7cff]/50 bg-gradient-to-r from-[#252d45] to-[#1a1f36]">
                  <CardContent className="pt-6">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                      <div>
                        <p className="text-gray-400 text-sm sm:text-base mb-2">Total Estimated Cost</p>
                        <p className="text-3xl sm:text-4xl font-bold text-[#4f7cff]">
                          ${result.total_cost.toFixed(2)}
                        </p>
                      </div>
                      <Badge className={cn('px-3 sm:px-4 py-2 text-sm sm:text-base border', getConfidenceColor(result.confidence))}>
                        {result.confidence} Confidence
                      </Badge>
                    </div>
                  </CardContent>
                </Card>

                {/* Action Bar */}
                <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
                  <Dialog open={showAdjustDialog} onOpenChange={setShowAdjustDialog}>
                    <DialogTrigger asChild>
                      <Button
                        variant="outline"
                        className="border-gray-600 text-gray-200 hover:bg-[#252d45] flex items-center gap-2 text-sm sm:text-base"
                      >
                        <Settings className="w-4 h-4" />
                        <span className="hidden sm:inline">Adjust Assumptions</span>
                        <span className="sm:hidden">Adjust</span>
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="border-gray-700 bg-[#252d45] text-white">
                      <DialogHeader>
                        <DialogTitle>Adjust Assumptions</DialogTitle>
                        <DialogDescription className="text-gray-400">
                          Modify calculation parameters for your estimate
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4">
                        <p className="text-sm text-gray-300">
                          Adjust your problem statement or usage scale to see how costs change.
                        </p>
                        <Button
                          onClick={() => setShowAdjustDialog(false)}
                          className="w-full bg-[#4f7cff] hover:bg-[#3d63dd]"
                        >
                          Done
                        </Button>
                      </div>
                    </DialogContent>
                  </Dialog>

                  <Button
                    onClick={handleExportCSV}
                    variant="outline"
                    className="border-gray-600 text-gray-200 hover:bg-[#252d45] flex items-center gap-2 text-sm sm:text-base"
                  >
                    <Download className="w-4 h-4" />
                    <span className="hidden sm:inline">Export CSV</span>
                    <span className="sm:hidden">CSV</span>
                  </Button>

                  <Button
                    onClick={handleExportPDF}
                    variant="outline"
                    className="border-gray-600 text-gray-200 hover:bg-[#252d45] flex items-center gap-2 text-sm sm:text-base"
                  >
                    <Download className="w-4 h-4" />
                    <span className="hidden sm:inline">Export PDF</span>
                    <span className="sm:hidden">PDF</span>
                  </Button>

                  <Button
                    onClick={() => {
                      setProblemStatement(DEFAULT_PROBLEM)
                      setResult(null)
                      setError(null)
                    }}
                    variant="outline"
                    className="border-gray-600 text-gray-200 hover:bg-[#252d45] flex items-center gap-2 text-sm sm:text-base"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span className="hidden sm:inline">Start New</span>
                    <span className="sm:hidden">New</span>
                  </Button>
                </div>
              </div>
            )}

            {!loading && !result && (
              <Card className="border-gray-700 bg-[#252d45] h-full flex items-center justify-center min-h-96">
                <div className="text-center space-y-4">
                  <div className="w-16 h-16 bg-[#1a1f36] rounded-lg flex items-center justify-center mx-auto">
                    <AlertCircle className="w-8 h-8 text-[#4f7cff]" />
                  </div>
                  <div>
                    <p className="text-gray-300 font-semibold mb-2 text-sm sm:text-base">No calculation yet</p>
                    <p className="text-gray-400 text-xs sm:text-sm">Enter your problem statement and click Calculate to get started</p>
                  </div>
                </div>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
