import { NextRequest, NextResponse } from 'next/server'

interface CalculateRequest {
  problem_statement: string
  usage_scale: 'Small' | 'Medium' | 'Large'
}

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

// Mock calculation logic - Replace with actual agent call
function calculateCredits(problemStatement: string, usageScale: string): CalculationResult {
  // Base costs vary by scale
  const scaleMultipliers = {
    Small: 1,
    Medium: 2.5,
    Large: 5,
  } as const

  const multiplier = scaleMultipliers[usageScale as keyof typeof scaleMultipliers] || 1

  // Estimate agent count based on problem complexity
  const keywords = {
    'knowledge base': 1,
    'slack': 1,
    'database': 1,
    'api': 1,
    'notification': 0.5,
    'chat': 1,
    'analysis': 1,
  }

  let baseAgentCount = 1
  Object.entries(keywords).forEach(([keyword, count]) => {
    if (problemStatement.toLowerCase().includes(keyword)) {
      baseAgentCount += count
    }
  })

  const agentCount = Math.ceil(baseAgentCount * multiplier)

  // Component breakdown
  const components = [
    {
      name: 'Agent Instances',
      quantity: agentCount,
      unit_cost: 10,
      subtotal: agentCount * 10,
    },
    {
      name: 'RAG/Knowledge Base',
      quantity: 1,
      unit_cost: 50,
      subtotal: 50,
    },
    {
      name: 'External Integrations',
      quantity: Math.floor(baseAgentCount / 2),
      unit_cost: 25,
      subtotal: Math.floor(baseAgentCount / 2) * 25,
    },
    {
      name: 'Storage (Monthly)',
      quantity: 1,
      unit_cost: 20 * multiplier,
      subtotal: 20 * multiplier,
    },
  ]

  // Token costs estimation
  const inputTokensBase = 5000
  const outputTokensBase = 3000
  const inputTokens = Math.round(inputTokensBase * multiplier)
  const outputTokens = Math.round(outputTokensBase * multiplier)

  const token_costs = [
    {
      model: 'Claude 3 Opus',
      input_tokens: inputTokens,
      output_tokens: outputTokens,
      cost: (inputTokens * 0.015 + outputTokens * 0.075) / 1000,
    },
    {
      model: 'Claude 3 Sonnet',
      input_tokens: Math.round(inputTokens * 0.6),
      output_tokens: Math.round(outputTokens * 0.6),
      cost: (Math.round(inputTokens * 0.6) * 0.003 + Math.round(outputTokens * 0.6) * 0.015) / 1000,
    },
  ]

  const componentTotal = components.reduce((sum, c) => sum + c.subtotal, 0)
  const tokenTotal = token_costs.reduce((sum, t) => sum + t.cost, 0)
  const total_cost = componentTotal + tokenTotal

  // Confidence based on specificity
  const hasDetails = problemStatement.length > 100
  const hasKeywords = Object.keys(keywords).some((k) => problemStatement.toLowerCase().includes(k))
  const confidence = hasDetails && hasKeywords ? 'High' : hasDetails ? 'Medium' : 'Low'

  return {
    architecture: {
      pattern: agentCount > 3 ? 'Multi-Agent Orchestration' : 'Single Agent',
      agent_count: agentCount,
      description: `Agentic system with ${agentCount} agent instance${agentCount > 1 ? 's' : ''} designed for ${usageScale.toLowerCase()}-scale deployment`,
    },
    components,
    token_costs,
    total_cost: Math.round(total_cost * 100) / 100,
    confidence: confidence as 'Low' | 'Medium' | 'High',
  }
}

export async function POST(request: NextRequest) {
  try {
    const body: CalculateRequest = await request.json()

    // Validate request
    if (!body.problem_statement || !body.usage_scale) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    // Call Lyzr Credit Estimation Coordinator Agent
    try {
      const coordinatorAgentId = process.env.LYZR_COORDINATOR_AGENT_ID || '6941372d4f5531c6f3c6c5f3'
      const apiKey = process.env.LYZR_API_KEY

      if (!apiKey) {
        console.warn('LYZR_API_KEY not configured, using mock calculation')
        const result = calculateCredits(body.problem_statement, body.usage_scale)
        return NextResponse.json(result)
      }

      const agentResponse = await fetch('https://api.lyzr.ai/agents/call', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          agent_id: coordinatorAgentId,
          input: {
            problem_statement: body.problem_statement,
            usage_scale: body.usage_scale,
            request_type: 'credit_estimation',
          },
        }),
      })

      if (!agentResponse.ok) {
        console.warn('Agent API call failed, falling back to mock calculation')
        const result = calculateCredits(body.problem_statement, body.usage_scale)
        return NextResponse.json(result)
      }

      const agentResult = await agentResponse.json()

      // Parse and structure the agent response
      if (agentResult.data) {
        return NextResponse.json(parseAgentResponse(agentResult.data))
      }

      // Fallback if response structure is different
      return NextResponse.json(agentResult)
    } catch (agentError) {
      console.warn('Agent call failed, using mock calculation:', agentError)
      const result = calculateCredits(body.problem_statement, body.usage_scale)
      return NextResponse.json(result)
    }
  } catch (error) {
    console.error('Calculation error:', error)
    return NextResponse.json(
      { error: 'Failed to calculate credits' },
      { status: 500 }
    )
  }
}

// Helper function to parse agent response into structured format
function parseAgentResponse(agentOutput: any): CalculationResult {
  // Extract structured data from agent output
  // Agent returns detailed analysis, architecture, and costs
  try {
    if (agentOutput.total_cost && agentOutput.architecture) {
      return {
        architecture: agentOutput.architecture,
        components: agentOutput.components || [],
        token_costs: agentOutput.token_costs || [],
        total_cost: agentOutput.total_cost,
        confidence: agentOutput.confidence || 'Medium',
      }
    }
  } catch (e) {
    console.error('Failed to parse agent response:', e)
  }

  // Fallback to mock if parsing fails
  return calculateCredits('', 'Medium')
}
