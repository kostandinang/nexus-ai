import chalk from "chalk";
import figlet from "figlet";

const BOX_WIDTH = 62;

const formatTitle = (text: string): string => {
  const plainContent = `  ${text}`;
  const padding = Math.max(0, BOX_WIDTH - plainContent.length - 2);
  return chalk.green("║") + chalk.bold.white(plainContent) + " ".repeat(padding) + chalk.green("║");
};

const formatInfo = (text: string): string => {
  const plainContent = `  ${text}`;
  const padding = Math.max(0, BOX_WIDTH - plainContent.length - 2);
  return chalk.green("║") + chalk.yellow(plainContent) + " ".repeat(padding) + chalk.green("║");
};

const formatLine = (label: string, value: string): string => {
  const plainContent = `  ${label}${value}`;
  const padding = Math.max(0, BOX_WIDTH - plainContent.length - 2);
  return chalk.green("║") + chalk.white(`  ${label}`) + chalk.cyan.bold(value) + " ".repeat(padding) + chalk.green("║");
};

const createBorder = (type: "top" | "middle" | "bottom"): string => {
  const chars = {
    top: { left: "╔", middle: "═", right: "╗" },
    middle: { left: "╠", middle: "═", right: "╣" },
    bottom: { left: "╚", middle: "═", right: "╝" }
  };
  
  const { left, middle, right } = chars[type];
  return chalk.green(left + middle.repeat(BOX_WIDTH - 2) + right);
};

const showAnimationFrames = (): Promise<void> => {
  const frames = [
    chalk.cyan("🤖 Initializing agents..."),
    chalk.yellow("🔗 Connecting LLM providers..."),
    chalk.green("🚀 Starting orchestrator..."),
    chalk.magenta("✨ Ready to orchestrate!")
  ];

  return new Promise((resolve) => {
    let frameIndex = 0;
    const animationInterval = setInterval(() => {
      process.stdout.write('\r' + ' '.repeat(50) + '\r');
      process.stdout.write(frames[frameIndex] || "");
      frameIndex++;
      
      if (frameIndex >= frames.length) {
        clearInterval(animationInterval);
        resolve();
      }
    }, 300);
  });
};

const showServerInfo = (port: number, host: string): void => {
  const banner = figlet.textSync("Nexus AI", {
    font: "ANSI Shadow",
    horizontalLayout: "fitted",
    verticalLayout: "fitted",
  });

  console.clear();
  console.log(chalk.magenta(banner));
  console.log("");
  console.log(createBorder("top"));
  console.log(formatTitle("🚀 Nexus AI Server Started Successfully!"));
  console.log(createBorder("middle"));
  console.log(formatLine("📡 Server URL: ", `http://${host}:${port}`));
  console.log(formatLine("📋 Health Check: ", `http://${host}:${port}/health`));
  console.log(formatLine("📚 API Docs: ", `http://${host}:${port}/api`));
  console.log(createBorder("middle"));
  console.log(formatInfo("🤖 Available Agents: ReAct • Planner • Reflexion"));
  console.log(formatInfo("🧠 LLM Providers: OpenAI • Anthropic Claude"));
  console.log(createBorder("bottom"));
  console.log("");
  console.log(chalk.dim.gray("  Press Ctrl+C to stop the server"));
  console.log("");
};

export const showStartupAnimation = async (port: number, host: string): Promise<void> => {
  await showAnimationFrames();
  
  setTimeout(() => {
    showServerInfo(port, host);
  }, 500);
};

export const showShutdownMessage = (signal: string): void => {
  console.log("");
  console.log(chalk.yellow("🛑 Received shutdown signal:", signal));
  console.log(chalk.cyan("🔄 Gracefully shutting down server..."));
  console.log(chalk.blue("🧹 Cleaning up orchestrator sessions..."));
};

export const showShutdownComplete = (): void => {
  console.log(chalk.green("✅ Server shutdown complete. Goodbye! 👋"));
};

export const showShutdownTimeout = (): void => {
  console.error(chalk.red("❌ Forced shutdown - timeout exceeded"));
};