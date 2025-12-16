// utils/imageMap.js

// Subjects (practice/study*.png)
export const subjectImages = {
  "11th Biology": require("../assets/practice/study4.png"),
  "11th Physics": require("../assets/practice/study5.png"),
  "11th Chemistry": require("../assets/practice/study3.png"),
  "12th Biology": require("../assets/practice/study1.png"),
  "12th Physics": require("../assets/practice/study2.png"),
  "12th Chemistry": require("../assets/practice/study6.png"),
  __default: require("../assets/practice/default.png"),
};

// Subject card theme (bg + button/text colors)
export const subjectTheme = {
  "11th Biology": { bg: "#32CD32", btn: "#248C24" },
  "11th Physics": { bg: "#B57170", btn: "#8C5756" },
  "11th Chemistry": { bg: "#E1AD01", btn: "#9B8108" },
  "12th Biology": { bg: "#00A86B", btn: "#088356" },
  "12th Physics": { bg: "#967969", btn: "#7D6659" },
  "12th Chemistry": { bg: "#CDC50A", btn: "#999308" },
  __default: { bg: "#e5e7eb", btn: "#111111" },
};

// Chapter images (chapterImg/*.png)
// NOTE: keep adding entries as you add assets. Keys must match chapter.name exactly.
export const chapterImages = {
  // Biology 11
  "The Living World": require("../assets/chapterImg/B11.1-Living-World.png"),
  "Biological Classification": require("../assets/chapterImg/B11.2-Biological-Classification.png"),
  "Plant Kingdom": require("../assets/chapterImg/B11.3-Plant-Kingdom.png"),
  "Animal Kingdom": require("../assets/chapterImg/B11.4-Animal-Kingdom.png"),
  "Morphology of Flowering Plants": require("../assets/chapterImg/B11.5-Morphology-of-Flowering-plants.png"),
  "Anatomy of Flowering Plants": require("../assets/chapterImg/B11.6-Anatomy-of-Flowering-Plants-01.png"),
  "Structural Organisation in Animals": require("../assets/chapterImg/B11.7-Structural-Organisation.png"),
  "Cell: The Unit of Life": require("../assets/chapterImg/B11.8-Cell-Unit-of-Life.png"),
  "Cell Cycle & Cell Division": require("../assets/chapterImg/B11.9-Cell-Cycle-&-Cell-Division.png"),
  "Photosynthesis in Higher Plants": require("../assets/chapterImg/B11.11-Photosynthesis.png"),
  "Respiration in Plants": require("../assets/chapterImg/B11.12-Respiration-in-Plants.png"),
  "Plant Growth & Development": require("../assets/chapterImg/B11.13-Plant-Growth-&-Development.png"),
  "Breathing & Exchange of Gases": require("../assets/chapterImg/B11.14-Breathing-&-Exchange.png"),
  "Body Fluids & Circulation": require("../assets/chapterImg/B11.15-Body-Fluids-&-Circulation.png"),
  "Excretory Products & Their Elimination": require("../assets/chapterImg/B11.16-Excretory-Products.png"),
  "Locomotion and Movement": require("../assets/chapterImg/B11.17-Locomotion.png"),
  "Neural Control & Coordination": require("../assets/chapterImg/B11.18-Neural-Control.png"),
  "Chemical Coordination & Integration": require("../assets/chapterImg/B11.19-Chemical-Control.png"),

  // Biology 12 (examples)
  "Human Reproduction": require("../assets/chapterImg/B12.2-Human-Reproduction.png"),
  "Reproductive Health": require("../assets/chapterImg/B12.3-Reproductive-Health.png"),
  "Principles of Inheritance & Variation": require("../assets/chapterImg/B12.4-Principles-of-Inheritance.png"),
  "Molecular Basis of Inheritance": require("../assets/chapterImg/B12.5-Molecular-Basis-of-inheritance.png"),
  "Evolution": require("../assets/chapterImg/B12.6-Evolution.png"),
  "Human Health and Disease": require("../assets/chapterImg/B12.7-Human-Health-&-Diseases.png"),
  "Microbes in Human Welfare": require("../assets/chapterImg/B12.8-Microbes-in-Human-Welfare.png"),
  "Biotechnology: Principles & Processes": require("../assets/chapterImg/B12.9-Biotechnology-Principles.png"),
  "Biotechnology and its Application": require("../assets/chapterImg/B12.10-Biotechnology-Applications.png"),
  "Organism & Population": require("../assets/chapterImg/B12.11-Organism-and-Populations.png"),
  "Ecosystem": require("../assets/chapterImg/B12.12-Ecosystem.png"),
  "Biodiversity & Conservation": require("../assets/chapterImg/B12.13-Biodiversity-and-Conservation.png"),
  "Sexual Reproduction in Flowering Plants": require("../assets/chapterImg/B12.1-Sexual-Reproduction-in-Flowering-Plants.png"),

  // Chemistry 11/12 (examples)
  "Basics Concepts in Chemistry": require("../assets/chapterImg/C11.1-Some-Basic-Concepts-of-Chemistry.png"),
  "Atomic Structure": require("../assets/chapterImg/C11.2-Structure-of-Atom.png"),
  "Classification of Elements & Periodicity in Properties": require("../assets/chapterImg/C11.3-Classification-of-Elements-and-Periodicity-in-Properties.png"),
  "Chemical Bonding & Molecular Structure": require("../assets/chapterImg/C11.4-Chemical-Bonding-and-Molecular-Structure.png"),
  "Equilibrium": require("../assets/chapterImg/C11.6-Equilibrium.png"),
  "Hydrocarbons": require("../assets/chapterImg/C11.9-Hydrocarbons.png"),
  "Solutions": require("../assets/chapterImg/C12.1-SOLUTIONS.png"),
  "Electrochemistry": require("../assets/chapterImg/C12.2-ELECTROCHEMISTRY.png"),
  "Chemical Kinetics": require("../assets/chapterImg/C12.3-CHEMICAL-KINETICS.png"),
  "Haloalkanes & Haloarenes": require("../assets/chapterImg/C12.6-Haloalkanes-and-Haloarenes.png"),
  "Alcohols, Phenols & Ethers": require("../assets/chapterImg/C12.7-Alcohols-Phenols-and-Ethers.png"),
  "Aldehydes, Ketones & Carboxylic Acids": require("../assets/chapterImg/C12.8-Aldehydes-Ketones-and-Carboxylic-Acids.png"),
  "Amines": require("../assets/chapterImg/C12.9-Amines.png"),
  "Biomolecules": require("../assets/chapterImg/C12.10-Biomolecules.png"),
  "Thermodynamics": require("../assets/chapterImg/C11.5-Thermodynamics.png"),
  "Redox Reactions": require("../assets/chapterImg/C11.7-Redox-Reactions.png"),
  "General Organic Chemistry": require("../assets/chapterImg/C11.8-General-Organic-Chemistry.png"),
  "d & f Block": require("../assets/chapterImg/C12.4-THE-d-AND-f-BLOCK-ELEMENTS.png"),
  "Coordination Compounds": require("../assets/chapterImg/C12.5-COORDINATION-COMPOUNDS.png"),

  // Physics (examples)
  "Units and Measurements": require("../assets/chapterImg/P11.1-Units-&-Measurement.png"),
  "Motion in a Straight Line": require("../assets/chapterImg/P11.2-Motion-in-A-Straight-Line.png"),
  "Motion in a Plane": require("../assets/chapterImg/P11.3-Motion-in-a-Plane.png"),
  "Laws of Motion": require("../assets/chapterImg/P11.4-Laws-of-Motion.png"),
  "Work, Power, Energy": require("../assets/chapterImg/P11.5-Work-Energy-and-Power.png"),
  "System of Particles & Rotational Motion": require("../assets/chapterImg/P11.6-System-of-Particles-and-Rotational-Motion.png"),
  "Gravitation": require("../assets/chapterImg/P11.7-Gravitation.png"),
  "Mechanical Properties of Solids": require("../assets/chapterImg/P11.8-Mechanical-Properties-of-Solids.png"),
  "Mechanical Properties of Fluids": require("../assets/chapterImg/P11.9-Mechanical-Properties-of-Fluids.png"),
  "Thermal Properties of Matter": require("../assets/chapterImg/P11.10-Thermal-Properties-of-Matter.png"),
  "Thermodynamics": require("../assets/chapterImg/P11.11-Thermodynamics.png"),
  "Kinetic Theory": require("../assets/chapterImg/P11.12-Kinetic-Theory.png"),
  "Oscillations": require("../assets/chapterImg/P11.13-Oscillations.png"),
  "Waves": require("../assets/chapterImg/P11.14-Waves.png"),
  "Electric Charges & Fields": require("../assets/chapterImg/P12.1-ELECTRIC-CHARGES-AND-FIELDS.png"),
  "Electrostatic Potential & Capacitance": require("../assets/chapterImg/P12.2-ELECTROSTATIC-POTENTIAL-AND-CAPACITANCE.png"),
  "Current Electricity": require("../assets/chapterImg/P12.3-CURRENT-ELECTRICITY.png"),
  "Moving Charges & Magnetism": require("../assets/chapterImg/P12.4-MOVING-CHARGES-AND-MAGNETISM.png"),
  "Magnetism & Matter": require("../assets/chapterImg/P12.5-MAGNETISM-AND-MATTER.png"),
  "Electromagnetic Induction": require("../assets/chapterImg/P12.6-ELECTROMAGNETIC-INDUCTION.png"),
  "Alternating Current": require("../assets/chapterImg/P12.7-ALTERNATING-CURRENT.png"),
  "Electromagnetic Waves": require("../assets/chapterImg/P12.8-ELECTROMAGNETIC-WAVES.png"),
  "Ray Optics": require("../assets/chapterImg/P12.9-RAY-OPTICS-AND-OPTICAL-INSTRUMENTS-01.png"),
  "Wave Optics": require("../assets/chapterImg/P12.10-WAVE-OPTICS.png"),
  "Dual Nature of Radiation & Matter": require("../assets/chapterImg/P12.11-DUAL-NATURE-OF-RADIATION-AND-MATTER.png"),
  "Atoms": require("../assets/chapterImg/P12.12-ATOMS.png"),
  "Nuclei": require("../assets/chapterImg/P12.13-NUCLEI.png"),
  "Semiconductors Electronics": require("../assets/chapterImg/P12.14-SEMICONDUCTOR-ELECTRONICS-MATERIALS-DEVICES-AND-SIMPLE-CIRCUITS.png"),

  __default: require("../assets/practice/default.png"),
};

export const getSubjectImage = (name) => subjectImages[name] || subjectImages.__default;
export const getSubjectTheme = (name) => subjectTheme[name] || subjectTheme.__default;
export const getChapterImage = (name) => chapterImages[name] || chapterImages.__default;
