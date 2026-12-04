import app from "./app.ts";

const port: number = Number(Bun.env.PORT ?? 3000);

const server = app.listen(port, () => {
	console.log(`Listening on port ${port}...`);
})

function closeServer() {
	server.close(() => {
		console.log('HTTP server closed');
		process.exit(0);
	});
}

process.on('SIGINT', () => {
	console.log('SIGINT signal received: closing HTTP server');
	closeServer();
});

process.on('SIGTERM', () => {
	console.log('SIGTERM signal received: closing HTTP server');
	closeServer();
});
