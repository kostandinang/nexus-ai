# Nexus AI API Documentation

Base URL: `http://localhost:3000/api/v1`

## Table of Contents

- [Authentication](#authentication)
- [Error Handling](#error-handling)
- [Rate Limiting](#rate-limiting)
- [Orchestration](#orchestration)
- [Session Management](#session-management)
- [Agent Management](#agent-management)
- [Tool Management](#tool-management)
- [System](#system)
- [Data Types](#data-types)
- [Testing](#testing)

## Authentication

The API uses API keys for LLM providers (OpenAI or Anthropic). Configure these in your environment variables:

```env
# Default provider
LLM_PROVIDER=openai  # or "anthropic"

# OpenAI Configuration
OPENAI_API_KEY=your_openai_api_key_here
OPENAI_MODEL=gpt-4

# Anthropic Configuration
ANTHROPIC_API_KEY=your_anthropic_api_key_here
ANTHROPIC_MODEL=claude-3-sonnet-20240229
```

## Error Handling

All API errors follow a consistent format:

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human readable error message",
    "details": [...],  // Optional additional details
    "timestamp": "2025-01-01T00:00:00.000Z"
  }
}
```

### Common Error Codes

- `VALIDATION_ERROR` - Request validation failed
- `ORCHESTRATION_FAILED` - Orchestration execution failed
- `SESSION_NOT_FOUND` - Requested session doesn't exist
- `TOOL_REGISTRATION_FAILED` - Tool registration failed
- `TOOL_EXECUTION_FAILED` - Tool execution failed
- `RATE_LIMIT_EXCEEDED` - Too many requests
- `NOT_FOUND` - Route not found
- `INTERNAL_ERROR` - Server error

## Rate Limiting

- **Limit**: 100 requests per minute per IP
- **Reset**: Every 60 seconds
- **Headers**: Rate limit info included in response headers
- **Error**: Returns 429 status code when exceeded

## Orchestration

### POST /orchestrate

Execute a multi-agent orchestration request.

**Request Body:**

```json
{
  "prompt": "Research the latest AI trends and create a summary with statistics",
  "agentType": "react",
  "llmProvider": "anthropic",
  "maxAgents": 3,
  "timeout": 120,
  "pipelineConfig": {
    "parallelExec": true,
    "enabledSteps": [
      "intent_detection",
      "agent_selection",
      "parallel_execution",
      "result_aggregation"
    ]
  },
  "context": {}
}
```

**Response (Success - 200):**

```json
{
  "sessionId": "abc123",
  "status": "completed",
  "detectedIntent": {
    "description": "Research and summarize AI trends with statistics",
    "requiredTools": ["web_search", "data_analyzer"],
    "complexity": "moderate",
    "suggestedAgentCount": 2
  },
  "agents": [
    {
      "agentId": "agent-1",
      "type": "react",
      "status": "completed",
      "output": "Based on my research...",
      "toolsUsed": ["web_search"],
      "steps": [
        {
          "stepId": "step-1",
          "type": "thought",
          "content": "I need to search for AI trends",
          "timestamp": "2025-01-01T00:00:00.000Z",
          "metadata": {}
        }
      ],
      "tokens": 450,
      "executionTimeMs": 5200
    }
  ],
  "executionTimeMs": 5200,
  "totalTokens": 450,
  "createdAt": "2025-01-01T00:00:00.000Z",
  "completedAt": "2025-01-01T00:00:05.000Z"
}
```

**curl Example:**

```bash
curl -X POST http://localhost:3000/api/v1/orchestrate \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "Analyze the performance of different sorting algorithms",
    "agentType": "react",
    "llmProvider": "openai",
    "maxAgents": 2,
    "timeout": 180
  }'
```

## Session Management

### GET /sessions

List all orchestration sessions.

**Response (200):**

```json
{
  "sessions": [
    {
      "id": "session-123",
      "status": "completed",
      "request": {
        /* Original request */
      },
      "response": {
        /* Orchestration response */
      },
      "createdAt": "2025-01-01T00:00:00.000Z",
      "updatedAt": "2025-01-01T00:00:05.000Z"
    }
  ],
  "count": 1,
  "timestamp": "2025-01-01T00:00:10.000Z"
}
```

**curl Example:**

```bash
curl http://localhost:3000/api/v1/sessions
```

### GET /sessions/{id}

Get details of a specific session.

**Parameters:**

- `id` (path) - Session ID

**Response (200):**

```json
{
  "id": "session-123",
  "status": "completed",
  "request": {
    "prompt": "Original prompt",
    "agentType": "react"
  },
  "response": {
    "sessionId": "session-123",
    "status": "completed",
    "agents": [...]
  },
  "createdAt": "2025-01-01T00:00:00.000Z",
  "updatedAt": "2025-01-01T00:00:05.000Z"
}
```

**Error (404):**

```json
{
  "error": {
    "code": "SESSION_NOT_FOUND",
    "message": "Session session-123 not found",
    "timestamp": "2025-01-01T00:00:00.000Z"
  }
}
```

**curl Example:**

```bash
curl http://localhost:3000/api/v1/sessions/session-123
```

### DELETE /sessions/{id}

Cancel a running session.

**Parameters:**

- `id` (path) - Session ID

**Response (200):**

```json
{
  "message": "Session session-123 cancelled successfully",
  "timestamp": "2025-01-01T00:00:00.000Z"
}
```

**Error (409):**

```json
{
  "error": {
    "code": "SESSION_NOT_CANCELLABLE",
    "message": "Session session-123 cannot be cancelled (status: completed)",
    "timestamp": "2025-01-01T00:00:00.000Z"
  }
}
```

**curl Example:**

```bash
curl -X DELETE http://localhost:3000/api/v1/sessions/session-123
```

## Agent Management

### GET /agents/types

List available agent types and their descriptions.

**Response (200):**

```json
{
  "agentTypes": [
    {
      "type": "react",
      "name": "ReAct Agent",
      "description": "Uses Reasoning and Acting in an interleaved manner to solve problems step by step",
      "features": [
        "step-by-step reasoning",
        "tool usage",
        "iterative problem solving"
      ]
    },
    {
      "type": "planner",
      "name": "Planner-Executor Agent",
      "description": "Creates comprehensive plans before execution and follows them systematically",
      "features": [
        "detailed planning",
        "systematic execution",
        "progress validation"
      ]
    },
    {
      "type": "reflexion",
      "name": "Reflexion Agent",
      "description": "Uses self-evaluation and iteration to improve response quality",
      "features": [
        "self-reflection",
        "quality evaluation",
        "iterative improvement"
      ]
    }
  ],
  "count": 3,
  "timestamp": "2025-01-01T00:00:00.000Z"
}
```

**curl Example:**

```bash
curl http://localhost:3000/api/v1/agents/types
```

## Tool Management

### GET /tools

List all registered tools.

**Response (200):**

```json
{
  "tools": [
    {
      "name": "web_search",
      "description": "Search the internet for information",
      "parameters": [
        {
          "name": "query",
          "type": "string",
          "description": "Search query terms",
          "required": true
        }
      ],
      "enabled": true
    },
    {
      "name": "calculator",
      "description": "Perform mathematical calculations",
      "parameters": [
        {
          "name": "expression",
          "type": "string",
          "description": "Mathematical expression to evaluate",
          "required": true
        }
      ],
      "enabled": true
    }
  ],
  "enabledCount": 2,
  "totalCount": 2,
  "timestamp": "2025-01-01T00:00:00.000Z"
}
```

**curl Example:**

```bash
curl http://localhost:3000/api/v1/tools
```

### POST /tools/register

Register a new custom tool.

**Request Body:**

```json
{
  "name": "weather_api",
  "description": "Get weather information for a location",
  "parameters": [
    {
      "name": "location",
      "type": "string",
      "description": "City name or coordinates",
      "required": true
    },
    {
      "name": "units",
      "type": "string",
      "description": "Temperature units (celsius, fahrenheit)",
      "required": false
    }
  ],
  "enabled": true
}
```

**Response (201):**

```json
{
  "message": "Tool 'weather_api' registered successfully",
  "tool": {
    "name": "weather_api",
    "description": "Get weather information for a location",
    "parameters": [
      {
        "name": "location",
        "type": "string",
        "description": "City name or coordinates",
        "required": true
      },
      {
        "name": "units",
        "type": "string",
        "description": "Temperature units (celsius, fahrenheit)",
        "required": false
      }
    ],
    "enabled": true
  },
  "timestamp": "2025-01-01T00:00:00.000Z"
}
```

**curl Example:**

```bash
curl -X POST http://localhost:3000/api/v1/tools/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "weather_api",
    "description": "Get weather information for a location",
    "parameters": [
      {
        "name": "location",
        "type": "string",
        "description": "City name or coordinates",
        "required": true
      }
    ],
    "enabled": true
  }'
```

### POST /tools/{toolName}/execute

Execute a specific tool directly.

**Parameters:**

- `toolName` (path) - Name of the tool to execute

**Request Body:**

```json
{
  "location": "New York",
  "units": "celsius"
}
```

**Response (200):**

```json
{
  "toolName": "weather_api",
  "parameters": {
    "location": "New York",
    "units": "celsius"
  },
  "result": {
    "success": true,
    "result": "Mock execution of weather_api with params: {\"location\":\"New York\",\"units\":\"celsius\"}"
  },
  "timestamp": "2025-01-01T00:00:00.000Z"
}
```

**curl Example:**

```bash
curl -X POST http://localhost:3000/api/v1/tools/calculator/execute \
  -H "Content-Type: application/json" \
  -d '{"expression": "2 + 2 * 3"}'
```

## System

### GET /health

Health check endpoint for monitoring.

**Response (200):**

```json
{
  "status": "healthy",
  "timestamp": "2025-01-01T00:00:00.000Z",
  "version": "1.0.0",
  "uptime": 123456,
  "dependencies": {
    "llm": "healthy",
    "tools": "healthy"
  }
}
```

**curl Example:**

```bash
curl http://localhost:3000/api/v1/health
```

### GET /metrics

Get system performance metrics.

**Response (200):**

```json
{
  "totalSessions": 150,
  "activeSessions": 3,
  "completedSessions": 140,
  "failedSessions": 7,
  "averageExecutionTime": 4500.5,
  "totalTokensUsed": 125000,
  "timestamp": "2025-01-01T00:00:00.000Z"
}
```

**curl Example:**

```bash
curl http://localhost:3000/api/v1/metrics
```

### GET /version

Get application version information.

**Response (200):**

```json
{
  "name": "nexus-ai",
  "version": "1.0.0",
  "node": "v20.0.0",
  "platform": "darwin",
  "arch": "arm64",
  "timestamp": "2025-01-01T00:00:00.000Z"
}
```

**curl Example:**

```bash
curl http://localhost:3000/api/v1/version
```

### GET /status

Get system resource usage (alias for /health).

## Data Types

### AgentType

```typescript
type AgentType = "react" | "planner" | "reflexion";
```

### LLMProvider

```typescript
type LLMProvider = "openai" | "anthropic";
```

### AgentStatus

```typescript
type AgentStatus = "pending" | "running" | "completed" | "failed" | "cancelled";
```

### StepType

```typescript
type StepType = "thought" | "action" | "observation" | "reflection";
```

### ToolParameter

```typescript
interface ToolParameter {
  name: string;
  type: "string" | "number" | "boolean" | "array" | "object";
  description: string;
  required: boolean;
  schema?: Record<string, unknown>;
}
```

### Pipeline Configuration

```typescript
interface PipelineConfig {
  enabledSteps?: string[];
  stepConfig?: Record<string, unknown>;
  parallelExec: boolean;
}
```

## Request/Response Examples

### Complete Orchestration Request

```bash
curl -X POST http://localhost:3000/api/v1/orchestrate \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "Create a detailed analysis of renewable energy trends in 2024, including statistics and future projections",
    "agentType": "react",
    "llmProvider": "anthropic",
    "maxAgents": 3,
    "timeout": 300,
    "pipelineConfig": {
      "parallelExec": true,
      "enabledSteps": [
        "intent_detection",
        "agent_selection",
        "tool_assignment",
        "parallel_execution",
        "result_aggregation",
        "quality_check"
      ],
      "stepConfig": {
        "maxAgents": 3,
        "qualityThreshold": 0.8
      }
    },
    "context": {
      "domain": "energy",
      "targetAudience": "technical"
    }
  }'
```

### Batch Tool Registration

```bash
# Register multiple tools
for tool in weather_api stock_api news_api; do
  curl -X POST http://localhost:3000/api/v1/tools/register \
    -H "Content-Type: application/json" \
    -d "{
      \"name\": \"$tool\",
      \"description\": \"Description for $tool\",
      \"parameters\": [
        {
          \"name\": \"query\",
          \"type\": \"string\",
          \"description\": \"Query parameter\",
          \"required\": true
        }
      ],
      \"enabled\": true
    }"
done
```

## Error Scenarios

### Validation Errors

```bash
# Missing required fields
curl -X POST http://localhost:3000/api/v1/orchestrate \
  -H "Content-Type: application/json" \
  -d '{}'

# Invalid agent type
curl -X POST http://localhost:3000/api/v1/orchestrate \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "Test",
    "agentType": "invalid_type"
  }'
```

### Configuration Errors

```bash
# Missing API key
curl -X POST http://localhost:3000/api/v1/orchestrate \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "Test",
    "agentType": "react",
    "llmProvider": "openai"
  }'

# Invalid provider
curl -X POST http://localhost:3000/api/v1/orchestrate \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "Test", 
    "agentType": "react",
    "llmProvider": "invalid_provider"
  }'
```

## Testing

### API Testing with curl

The API can be thoroughly tested using curl commands. Start the server first:

```bash
pnpm start
```

#### Health Check
```bash
# Basic health check
curl http://localhost:3000/api/v1/health | jq .

# Get application version
curl http://localhost:3000/api/v1/version | jq .

# Get system metrics
curl http://localhost:3000/api/v1/metrics | jq .
```

#### Agent Types
```bash
# List available agent types
curl http://localhost:3000/api/v1/agents/types | jq .
```

#### Tool Management
```bash
# List all tools
curl http://localhost:3000/api/v1/tools | jq .

# Register a new tool
curl -X POST http://localhost:3000/api/v1/tools/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "test_tool",
    "description": "A test tool for demonstration",
    "parameters": [
      {
        "name": "input",
        "type": "string",
        "description": "Test input parameter",
        "required": true
      }
    ],
    "enabled": true
  }' | jq .

# Execute a tool
curl -X POST http://localhost:3000/api/v1/tools/test_tool/execute \
  -H "Content-Type: application/json" \
  -d '{"input": "Hello World"}' | jq .
```

#### Session Management
```bash
# List all sessions
curl http://localhost:3000/api/v1/sessions | jq .

# Get specific session (replace with actual session ID)
curl http://localhost:3000/api/v1/sessions/session-123 | jq .

# Cancel a session (replace with actual session ID)
curl -X DELETE http://localhost:3000/api/v1/sessions/session-123 | jq .
```

#### Orchestration Testing

**Note**: These tests require valid API keys configured.

```bash
# Test with OpenAI (requires OPENAI_API_KEY)
curl -X POST http://localhost:3000/api/v1/orchestrate \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "Calculate the fibonacci sequence up to 10 numbers",
    "agentType": "react",
    "llmProvider": "openai",
    "maxAgents": 1,
    "timeout": 60
  }' | jq .

# Test with Anthropic Claude (requires ANTHROPIC_API_KEY)
curl -X POST http://localhost:3000/api/v1/orchestrate \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "Explain the concept of recursion with examples",
    "agentType": "planner",
    "llmProvider": "anthropic",
    "maxAgents": 1,
    "timeout": 90
  }' | jq .
```

#### Error Testing
```bash
# Test validation errors
curl -X POST http://localhost:3000/api/v1/orchestrate \
  -H "Content-Type: application/json" \
  -d '{}' | jq .

# Test invalid agent type
curl -X POST http://localhost:3000/api/v1/orchestrate \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "Test",
    "agentType": "invalid_type"
  }' | jq .

# Test non-existent session
curl http://localhost:3000/api/v1/sessions/nonexistent | jq .

# Test non-existent route
curl http://localhost:3000/api/v1/nonexistent | jq .
```

### Test Scripts

Create test scripts for automated testing:

**test-api.sh**
```bash
#!/bin/bash
BASE_URL="http://localhost:3000/api/v1"

echo "🧪 Testing Multi-Agent Orchestrator API"
echo "======================================"

# Health checks
echo "\n📊 Health Check:"
curl -s $BASE_URL/health | jq -r '.status'

echo "\n📋 Version:"
curl -s $BASE_URL/version | jq -r '.version'

# Agent types
echo "\n🤖 Available Agents:"
curl -s $BASE_URL/agents/types | jq -r '.agentTypes[].name'

# Tools
echo "\n🛠️  Available Tools:"
curl -s $BASE_URL/tools | jq -r '.tools[].name'

# Sessions (should be empty initially)
echo "\n📝 Active Sessions:"
curl -s $BASE_URL/sessions | jq -r '.count'

echo "\n✅ API tests completed"
```

**test-validation.sh**
```bash
#!/bin/bash
BASE_URL="http://localhost:3000/api/v1"

echo "🔍 Testing API Validation"
echo "========================"

# Test empty request
echo "\n❌ Testing empty request:"
curl -s -X POST $BASE_URL/orchestrate \
  -H "Content-Type: application/json" \
  -d '{}' | jq -r '.error.code'

# Test invalid agent type
echo "\n❌ Testing invalid agent type:"
curl -s -X POST $BASE_URL/orchestrate \
  -H "Content-Type: application/json" \
  -d '{"prompt":"test","agentType":"invalid"}' | jq -r '.error.details[0].message'

# Test missing API key (will fail without keys)
echo "\n❌ Testing missing API configuration:"
curl -s -X POST $BASE_URL/orchestrate \
  -H "Content-Type: application/json" \
  -d '{"prompt":"test","agentType":"react"}' | jq -r '.error.code'

echo "\n✅ Validation tests completed"
```

Make scripts executable and run:
```bash
chmod +x test-api.sh test-validation.sh
./test-api.sh
./test-validation.sh
```

### Unit Testing

Run the test suite:

```bash
# Run all tests
pnpm test

# Run tests with coverage
pnpm run test:coverage

# Run tests in watch mode
pnpm test --watch
```

### Load Testing

For load testing, use tools like `ab` (Apache Bench) or `hey`:

```bash
# Install hey (if not already installed)
go install github.com/rakyll/hey@latest

# Test health endpoint
hey -n 100 -c 10 http://localhost:3000/api/v1/health

# Test with POST requests (requires API keys)
hey -n 10 -c 2 -m POST \
  -H "Content-Type: application/json" \
  -d '{"prompt":"test","agentType":"react"}' \
  http://localhost:3000/api/v1/orchestrate
```

### Integration Testing

For full integration testing with real API keys:

```bash
# Set up environment
cp .env.example .env
# Edit .env with your API keys

# Test OpenAI integration
LLM_PROVIDER=openai pnpm start &
SERVER_PID=$!
sleep 3
curl -X POST http://localhost:3000/api/v1/orchestrate \
  -H "Content-Type: application/json" \
  -d '{"prompt":"What is 2+2?","agentType":"react"}'
kill $SERVER_PID

# Test Anthropic integration
LLM_PROVIDER=anthropic pnpm start &
SERVER_PID=$!
sleep 3
curl -X POST http://localhost:3000/api/v1/orchestrate \
  -H "Content-Type: application/json" \
  -d '{"prompt":"Explain photosynthesis","agentType":"planner"}'
kill $SERVER_PID
```

### Monitoring & Debugging

```bash
# Monitor logs in development
pnpm run dev

# Check application metrics
curl http://localhost:3000/api/v1/metrics | jq .

# Monitor active sessions
watch -n 2 'curl -s http://localhost:3000/api/v1/sessions | jq ".count"'
```

### Docker Testing

```bash
# Test with Docker
docker-compose up -d
sleep 10

# Run API tests against Docker container
BASE_URL="http://localhost:3000/api/v1"
curl $BASE_URL/health | jq .

# Cleanup
docker-compose down
```
