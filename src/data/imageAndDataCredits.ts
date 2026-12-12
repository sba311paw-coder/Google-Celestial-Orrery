export interface ImageAndDataCreditEntry {
  id: string;
  title: string;
  category: 'Real Photo / Mosaic' | 'Scientific Data' | 'Simulation / Model';
  credit: string;
  license: string;
  description: string;
  url?: string;
}

/**
 * Complete attribution ledger for every real image, scientific dataset,
 * and clearly-labelled simulation/model used in Celestial Orrery.
 */
export const IMAGE_AND_DATA_CREDITS: ImageAndDataCreditEntry[] = [
  {
    id: 'eso-milky-way-panorama',
    title: 'Milky Way 360° All-Sky Panorama (eso0932a)',
    category: 'Real Photo / Mosaic',
    credit: 'ESO/S. Brunier',
    license: 'CC BY 4.0',
    description:
      'Equirectangular optical panorama of the full night sky aligned to Galactic coordinates for the real-photo sky backdrop and open-space VR dome.',
    url: 'https://www.eso.org/public/images/eso0932a/',
  },
  {
    id: 'eht-m87-star',
    title: 'M87* Black Hole Radio Image (eso1907a)',
    category: 'Real Photo / Mosaic',
    credit: 'Event Horizon Telescope Collaboration',
    license: 'CC BY 4.0',
    description:
      '1.3 mm VLBI horizon-scale radio image of the 6.5-billion-solar-mass supermassive black hole in Messier 87 (~42 µas emission ring).',
    url: 'https://www.eso.org/public/images/eso1907a/',
  },
  {
    id: 'eht-sgr-a-star',
    title: 'Sagittarius A* Black Hole Radio Image (eso2208-eht-mwa)',
    category: 'Real Photo / Mosaic',
    credit: 'Event Horizon Telescope Collaboration',
    license: 'CC BY 4.0',
    description:
      '1.3 mm VLBI horizon-scale radio image of the Milky Way central black hole (~51.8 µas emission ring).',
    url: 'https://www.eso.org/public/images/eso2208-eht-mwa/',
  },
  {
    id: 'nasa-svs-13326',
    title: 'Black Hole Accretion Disk Visualization Guide (SVS 13326)',
    category: 'Simulation / Model',
    credit: "NASA's Goddard Space Flight Center/Jeremy Schnittman",
    license: 'NASA Public Domain',
    description:
      'Annotated general-relativity diagram explaining the photon ring, shadow, and Doppler-beamed accretion disk.',
    url: 'https://svs.gsfc.nasa.gov/13326',
  },
  {
    id: 'nasa-3d-resources',
    title: 'Planetary & Lunar Surface Maps and 3D Models (NASA-3D-Resources)',
    category: 'Real Photo / Mosaic',
    credit: 'NASA (Earth, Moon, Mars, Venus, Jupiter, Saturn, Neptune & spacecraft/supernova 3D assets)',
    license: 'NASA Public Domain',
    description:
      'Public-domain NASA global mosaics and 3D models loaded lazily via the server proxy. Mercury, Uranus, and exoplanets are explicitly labelled as procedural artist models.',
    url: 'https://github.com/nasa/NASA-3D-Resources',
  },
  {
    id: 'nasa-image-library',
    title: 'Real Galaxy Photographs (NASA Image and Video Library)',
    category: 'Real Photo / Mosaic',
    credit: 'NASA / ESA / Hubble / JWST / Chandra / Spitzer (credited per image)',
    license: 'NASA Public Domain / Individual Asset Credits',
    description:
      'Live search results for neighboring galaxies in the Galaxy Explorer with per-photo photographer/center attribution and source links.',
    url: 'https://images.nasa.gov/',
  },
  {
    id: 'planetary-interiors',
    title: 'Planetary & Lunar Interior Models (Journey Inside)',
    category: 'Scientific Data',
    credit: 'PREM (Dziewonski & Anderson 1981), NASA InSight SEIS, Apollo PSE & GRAIL, NASA Juno, Cassini Ring Seismology, NASA Fact Sheets',
    license: 'Published Scientific Literature / NASA Public Domain',
    description:
      'Measured seismic/gravity constraints and published interior models for all Solar System planets and the Moon. Always displayed with the notice that interior views are scientific models, not photographs.',
    url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/',
  },
  {
    id: 'hyg-star-database',
    title: 'HYG Database v4.4',
    category: 'Scientific Data',
    credit: 'David Nash (astronexus)',
    license: 'CC BY-SA 4.0',
    description:
      'Real J2000 positions, apparent magnitudes, B−V colour indices, distances, spectral types, and star designations for ~119,613 stars, compiled locally into compact offline binary files and shared under CC BY-SA 4.0.',
    url: 'https://codeberg.org/astronexus/hyg',
  },
  {
    id: 'nasa-jpl-horizons',
    title: 'NASA/JPL-Caltech Solar System Dynamics, Horizons System',
    category: 'Scientific Data',
    credit: 'NASA/JPL-Caltech Solar System Dynamics, Horizons System',
    license: 'NASA Public Domain (U.S. Government Work)',
    description:
      'Precomputed Ecliptic J2000 state-vector tables (2026–2028) for Mercury through Neptune, Pluto, 1 Ceres, 4 Vesta, Earth’s Moon, Voyager 1 & 2, Parker Solar Probe, Juno, and JWST, evaluated locally with cubic Hermite interpolation.',
    url: 'https://ssd.jpl.nasa.gov/horizons/',
  },
  {
    id: 'catalogs-and-ephemerides',
    title: 'Orbital, Stellar, Extragalactic & Black Hole Catalogs',
    category: 'Scientific Data',
    credit: 'NASA/JPL Horizons & SBDB, NASA Exoplanet Archive, ESA Gaia DR3, CDS SIMBAD, Cosmicflows-4, BeSSeL',
    license: 'Public Scientific Archives',
    description:
      'Heliocentric orbital elements, Voyager 1 & 2 trajectories, 51 nearby stars, 36 extragalactic coordinates, and 15 Cosmic Web / JWST landmarks.',
    url: 'https://exoplanetarchive.ipac.caltech.edu/',
  },
  {
    id: 'gr-and-procedural-simulations',
    title: 'Interactive General Relativity & Procedural Visuals',
    category: 'Simulation / Model',
    credit: 'Celestial Orrery WebGL Shaders',
    license: 'Application Simulation',
    description:
      'The interactive black hole close-up ray-bending view, planetary cutaway cross-sections, Mercury/Uranus/exoplanet procedural textures, and simple starfield fallback are clearly labelled as scientific simulations or artist models, never photographs.',
  },
];
