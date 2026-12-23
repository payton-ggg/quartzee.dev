import {
	About,
	SkillsGraph,
	ExperienceSection,
	TelegramFeed,
	Contact,
	AnimatedTitle,
	FontSelector,
	KyivClock,
	KyivWeather,
	CVFolder,
	MusicPlayer,
	ParallaxBackground,
	SnowEffect,
	FullpageNavigation,
} from "./components";
import { useScrollSpy } from "./hooks/useScrollSpy";

const SECTIONS = [
	{ id: "hero", label: "Overview", short: "01" },
	{ id: "skills", label: "Skills Network", short: "02" },
	{ id: "experience", label: "Experience", short: "03" },
	{ id: "transmissions", label: "Transmissions", short: "04" },
	{ id: "contact", label: "Connect", short: "05" },
];

const SECTION_IDS = SECTIONS.map((section) => section.id);

const SECTION_CLASS =
	"w-full flex justify-center relative z-10 px-2 sm:px-4 md:px-8 py-10 sm:py-16";

function App() {
	const { currentSection, progress, goToSection } = useScrollSpy(SECTION_IDS);

	return (
		<div className="relative w-full min-h-[100dvh] overflow-x-clip bg-[#0c0d0e] text-white font-mono select-none">
			{/* Background Parallax Multi-layer */}
			<ParallaxBackground
				currentSection={currentSection}
				totalSections={SECTIONS.length}
			/>

			<SnowEffect />

			{/* Floating System Widgets */}
			<FontSelector />
			<MusicPlayer />
			<KyivClock />

			<KyivWeather />
			<CVFolder />
			<AnimatedTitle />

			{/* Side Dots & Progress Bar Navigation */}
			<FullpageNavigation
				currentSection={currentSection}
				totalSections={SECTIONS.length}
				sections={SECTIONS}
				goToSection={goToSection}
				progress={progress}
			/>

			<main className="w-full">
				<section id="hero" className={`${SECTION_CLASS} min-h-[100dvh] items-center`}>
					<About onScrollDown={() => goToSection(1)} />
				</section>

				<section id="skills" className={SECTION_CLASS}>
					<SkillsGraph />
				</section>

				<section id="experience" className={SECTION_CLASS}>
					<ExperienceSection />
				</section>

				<section id="transmissions" className={SECTION_CLASS}>
					<TelegramFeed />
				</section>

				<section id="contact" className={SECTION_CLASS}>
					<Contact />
				</section>
			</main>
		</div>
	);
}

export default App;
