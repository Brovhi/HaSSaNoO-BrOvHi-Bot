export default {
    name: 'sysinfo',
    category: 'Utility',
    description: 'Check bot system info',
    async run({ reply }) {
        const uptime = process.uptime();
        const hours = Math.floor(uptime / 3600);
        const minutes = Math.floor((uptime % 3600) / 60);
        const seconds = Math.floor(uptime % 60);
        const mem = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);
        
        await reply(`💻 *SYSTEM INFO*\n\n⏱️ *Uptime:* ${hours}h ${minutes}m ${seconds}s\n💾 *RAM Usage:* ${mem} MB\n⚙️ *Platform:* ${process.platform}`);
    }
};
