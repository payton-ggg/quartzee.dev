import {
	About,
	Skills,
	ExperienceSection,
	TelegramFeed,
	Sport,
	Contact,
	AnimatedTitle,
	CVFolder,
	MusicPlayer,
	CrystalBackground,
	SnowEffect,
} from "./components";

const SECTION = "relative z-10 px-5 md:px-16 py-10 md:py-20";
const WRAP = "mx-auto w-full max-w-[1312px]";

function App() {
	return (
		<div className="relative w-full min-h-[100dvh] overflow-x-clip bg-[#0b0d0e] text-white select-none">
			<CrystalBackground />
			<SnowEffect />

			<MusicPlayer />
			<CVFolder />
			<AnimatedTitle />

			<main>
				<section id="hero" className={SECTION}>
					<div className={WRAP}>
						<About />
					</div>
				</section>

				<section id="skills" className={SECTION}>
					<div className={WRAP}>
						<Skills />
					</div>
				</section>

				<section id="experience" className={SECTION}>
					<div className={WRAP}>
						<ExperienceSection />
					</div>
				</section>

				<section id="sport" className={SECTION}>
					<div className={WRAP}>
						<Sport />
					</div>
				</section>

				<section id="transmissions" className={SECTION}>
					<div className={WRAP}>
						<TelegramFeed />
					</div>
				</section>

				<section id="contact" className="relative z-10 mt-12">
					<div data-snow className="h-px bg-green-400" />
					<div className="bg-green-400 px-5 md:px-16 pt-12 pb-8 md:pb-28">
						<div className={WRAP}>
							<Contact />
						</div>
					</div>
				</section>
			</main>
		</div>
	);
}

export default App;
