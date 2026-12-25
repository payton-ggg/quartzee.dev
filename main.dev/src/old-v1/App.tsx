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
	FullpageNavigation,
} from "./components";
import { useFullpageScroll } from "./hooks/useFullpageScroll";

const SECTIONS = [
	{ id: "hero", label: "Overview", short: "01" },
	{ id: "skills", label: "Skills Network", short: "02" },
	{ id: "experience", label: "Experience", short: "03" },
	{ id: "transmissions", label: "Transmissions", short: "04" },
	{ id: "contact", label: "Connect", short: "05" },
];

function App() {
	const { currentSection, goToSection, nextSection, progress } =
		useFullpageScroll({
			totalSections: SECTIONS.length,
			transitionDuration: 750,
		});

	return (
		<div className="relative w-screen h-[100dvh] overflow-hidden bg-[#0c0d0e] text-white font-mono select-none">
			<ParallaxBackground
				currentSection={currentSection}
				totalSections={SECTIONS.length}
			/>

			<FontSelector />
			<MusicPlayer />
			<KyivClock />

			<KyivWeather />
			<CVFolder />
			<AnimatedTitle />

			<FullpageNavigation
				currentSection={currentSection}
				totalSections={SECTIONS.length}
				sections={SECTIONS}
				goToSection={goToSection}
				progress={progress}
			/>

			<main
				className="w-full h-full transition-transform duration-750 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
				style={{
					transform: `translateY(-${currentSection * 100}%)`,
				}}
			>
				<section className="w-full h-[100dvh] flex items-center justify-center relative z-10 px-2 sm:px-4 md:px-8 py-6 sm:py-6 overflow-hidden">
					<About onScrollDown={nextSection} />
				</section>

				<section className="w-full h-[100dvh] flex items-center justify-center relative z-10 px-2 sm:px-4 md:px-8 py-6 sm:py-6 overflow-hidden">
					<SkillsGraph />
				</section>

				<section className="w-full h-[100dvh] flex items-center justify-center relative z-10 px-2 sm:px-4 md:px-8 py-6 sm:py-6 overflow-hidden">
					<ExperienceSection />
				</section>

				<section className="w-full h-[100dvh] flex items-center justify-center relative z-10 px-2 sm:px-4 md:px-8 py-6 sm:py-6 overflow-hidden">
					<TelegramFeed />
				</section>

				<section className="w-full h-[100dvh] flex items-center justify-center relative z-10 px-2 sm:px-4 md:px-8 py-6 sm:py-6 overflow-hidden">
					<Contact />
				</section>
			</main>
		</div>
	);
}

export default App;
